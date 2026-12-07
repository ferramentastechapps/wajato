import { prisma } from '@/lib/prisma';
import {
  handleChatbotIncomingDebounced,
  isPhoneInCampaignCooldown,
  setChatbotCooldown,
} from '@/lib/chatbot-processor';
import { formatMessageText } from '@/lib/spintax';
import { redisConnection } from '@/lib/redis';

/**
 * Entrega o template principal de campanha ao detectar resposta ao gancho anti-bloqueio,
 * ou delega a mensagem para o chatbot debounced quando não houver gancho pendente.
 */
export async function deliverHookReplyOrRouteChatbot(params: {
  phone: string;
  pushName: string | null;
  messageText: string;
  instanceName: string;
}): Promise<void> {
  const { phone, pushName, messageText, instanceName } = params;
  let hookHandled = false;

  const isCooldownActive = await isPhoneInCampaignCooldown(phone);
  if (isCooldownActive) {
    hookHandled = true;
    console.log(
      `[Webhook] 🔇 Contato ${phone} enviou mensagem durante a janela pós-gancho ("${messageText}"). Chatbot suprimido para evitar mensagens duplicadas.`
    );
  } else {
    try {
      const pendingHookLog = await prisma.messageLog.findFirst({
        where: {
          contact: { phone },
          hookStatus: 'SENT',
          status: 'PENDING',
        },
        include: {
          contact: true,
          campaign: {
            include: {
              template: true,
              group: true,
            },
          },
        },
        orderBy: { hookSentAt: 'desc' },
      });

      if (pendingHookLog && pendingHookLog.campaign.status === 'SENDING') {
        const lockKey = `wajato:lock:hook:${phone}`;
        let lockAcquired = false;
        try {
          const lockRes = await redisConnection.set(
            lockKey,
            '1',
            'EX',
            15,
            'NX'
          );
          lockAcquired = lockRes === 'OK';
        } catch {
          lockAcquired = true;
        }

        if (!lockAcquired) {
          console.log(
            `[Webhook] ⏳ Resposta ao gancho de ${phone} já está sendo processada por outra requisição simultânea.`
          );
          hookHandled = true;
        } else {
          console.log(
            `[Webhook] 🎯 Contato ${phone} respondeu à mensagem prévia! Disparando template principal...`
          );
          hookHandled = true;

          await setChatbotCooldown(phone, 90);

          await prisma.messageLog.update({
            where: { id: pendingHookLog.id },
            data: {
              hookStatus: 'REPLIED',
              hookRepliedAt: new Date(),
            },
          });

          const template = pendingHookLog.campaign.template;
          const contactName =
            pendingHookLog.contact.name || pushName || 'Cliente';
          const groupLink = pendingHookLog.campaign.group?.description || '';

          const allVariants = [
            template.body,
            ...(pendingHookLog.campaign.messageVariants || []),
          ];
          const chosenVariantIndex = Math.floor(
            Math.random() * allVariants.length
          );
          const chosenVariant = allVariants[chosenVariantIndex];
          const mainMessageText = formatMessageText(chosenVariant, {
            name: contactName,
            link: groupLink,
          });

          const { evolutionApi, extractSentMessageId } =
            await import('@/lib/evolution');
          const mainSendRes = template.imageUrl
            ? await evolutionApi.sendMediaMessage(
                instanceName,
                phone,
                template.imageUrl,
                'image',
                mainMessageText
              )
            : await evolutionApi.sendTextMessage(
                instanceName,
                phone,
                mainMessageText
              );
          const mainMessageId = extractSentMessageId(mainSendRes);

          await prisma.messageLog.update({
            where: { id: pendingHookLog.id },
            data: {
              status: 'SENT',
              sentAt: new Date(),
              variantIndex: chosenVariantIndex,
              variantText: chosenVariant,
              error: null,
              ...(mainMessageId ? { messageId: mainMessageId } : {}),
            },
          });

          console.log(
            `[Webhook] ✅ Template principal entregue com sucesso para ${phone} pós-resposta.`
          );

          try {
            await redisConnection.del(lockKey);
          } catch {}
        }
      }
    } catch (hookDeliverErr: any) {
      console.error(
        `[Webhook] Erro ao entregar template principal pós-resposta para ${phone}:`,
        hookDeliverErr?.message
      );
    }
  }

  if (!hookHandled) {
    let contactCompanyId: string | null = null;
    try {
      const contactRow = await prisma.contact.findUnique({
        where: { phone },
        select: { companyId: true },
      });
      contactCompanyId = contactRow?.companyId || null;
    } catch {}

    handleChatbotIncomingDebounced(phone, messageText, instanceName, {
      companyId: contactCompanyId,
    });
  }
}
