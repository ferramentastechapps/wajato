import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { reportChipSuccess } from '@/lib/chip-router';
import {
  handleChatbotIncomingDebounced,
  isPhoneInCampaignCooldown,
  setChatbotCooldown,
} from '@/lib/chatbot-processor';
import { formatMessageText } from '@/lib/spintax';
import { recordMessageLogMainInstance } from '@/lib/message-log-tracking';
import { redisConnection } from '@/lib/redis';
import { expandBrazilianPhoneVariants } from '@/lib/chat-phone';
import { queueTemplateDownloadCheck } from '@/lib/template-followup-queue';
import { toWebhookErrMeta } from '@/lib/webhook/types';

async function acquireHookLock(phone: string): Promise<boolean> {
  const lockKey = `wajato:lock:hook:${phone}`;
  try {
    const lockRes = await redisConnection.set(lockKey, '1', 'EX', 15, 'NX');
    return lockRes === 'OK';
  } catch {
    return true;
  }
}

async function dispatchMainHookTemplate(params: {
  logId: string;
  phone: string;
  contactName: string;
  instanceName: string;
  template: { body: string; imageUrl: string | null };
  messageVariants: string[];
  groupLink: string;
}): Promise<void> {
  const {
    logId,
    phone,
    contactName,
    instanceName,
    template,
    messageVariants,
    groupLink,
  } = params;
  const allVariants = [template.body, ...messageVariants];
  const chosenVariantIndex = Math.floor(Math.random() * allVariants.length);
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
    : await evolutionApi.sendTextMessage(instanceName, phone, mainMessageText);
  const mainMessageId = extractSentMessageId(mainSendRes);

  await prisma.messageLog.update({
    where: { id: logId },
    data: {
      status: 'SENT',
      sentAt: new Date(),
      deliveredAt: null,
      readAt: null,
      variantIndex: chosenVariantIndex,
      variantText: chosenVariant,
      error: null,
      ...(mainMessageId ? { messageId: mainMessageId } : {}),
    },
  });
  await recordMessageLogMainInstance(logId, instanceName);

  await reportChipSuccess(instanceName, 'CAMPAIGN');
}

async function tryDeliverPendingHook(
  phone: string,
  pushName: string | null,
  instanceName: string
): Promise<boolean> {
  const phoneVariants = expandBrazilianPhoneVariants(phone);
  const pendingHookLog = await prisma.messageLog.findFirst({
    where: {
      contact: {
        phone: { in: phoneVariants.length > 0 ? phoneVariants : [phone] },
      },
      hookStatus: 'SENT',
      status: 'PENDING',
    },
    include: {
      contact: true,
      campaign: {
        include: { template: true, group: true },
      },
    },
    orderBy: { hookSentAt: 'desc' },
  });

  if (!pendingHookLog || pendingHookLog.campaign.status !== 'SENDING') {
    return false;
  }

  const lockAcquired = await acquireHookLock(phone);
  if (!lockAcquired) {
    logger.info(
      `[Webhook] ⏳ Resposta ao gancho de ${phone} já está sendo processada por outra requisição simultânea.`
    );
    return true;
  }

  logger.info(
    `[Webhook] 🎯 Contato ${phone} respondeu à mensagem prévia! Disparando template principal...`
  );

  await setChatbotCooldown(phone, 4);
  await prisma.messageLog.update({
    where: { id: pendingHookLog.id },
    data: { hookStatus: 'REPLIED', hookRepliedAt: new Date() },
  });

  const contactName = pendingHookLog.contact.name || pushName || 'Cliente';
  await dispatchMainHookTemplate({
    logId: pendingHookLog.id,
    phone,
    contactName,
    instanceName,
    template: pendingHookLog.campaign.template,
    messageVariants: pendingHookLog.campaign.messageVariants || [],
    groupLink: pendingHookLog.campaign.group?.description || '',
  });

  await queueTemplateDownloadCheck({
    phone,
    instanceName,
    templateSentAtMs: Date.now(),
    companyId: pendingHookLog.campaign.companyId ?? null,
    contactName,
    templateName: pendingHookLog.campaign.template?.name ?? null,
  });

  logger.info(
    `[Webhook] ✅ Template principal entregue com sucesso para ${phone} pós-resposta.`
  );

  try {
    await redisConnection.del(`wajato:lock:hook:${phone}`);
  } catch {}

  return true;
}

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
    logger.info(
      `[Webhook] 🔇 Contato ${phone} enviou mensagem durante a janela pós-gancho ("${messageText}"). Chatbot suprimido para evitar mensagens duplicadas.`
    );
  } else {
    try {
      hookHandled = await tryDeliverPendingHook(phone, pushName, instanceName);
    } catch (hookDeliverErr: unknown) {
      logger.error(
        `[Webhook] Erro ao entregar template principal pós-resposta para ${phone}`,
        toWebhookErrMeta(hookDeliverErr)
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
