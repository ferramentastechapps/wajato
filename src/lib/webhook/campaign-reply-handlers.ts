import { prisma } from '@/lib/prisma';
import { detectOptOutRequest } from '@/lib/opt-out';
import { attributeCampaignReply } from '@/lib/webhook/owner-alert-attribution';
import { deliverHookReplyOrRouteChatbot } from '@/lib/webhook/hook-reply-delivery';

/**
 * Processa pedido de opt-out (marca contato, adiciona tag e envia confirmação).
 */
async function processInboundOptOut(params: {
  phone: string;
  pushName: string | null;
  messageText: string;
  instanceName: string;
}): Promise<void> {
  const { phone, pushName, messageText, instanceName } = params;
  try {
    let companyName = '';
    try {
      const contactForCompany = await prisma.contact.findUnique({
        where: { phone },
        include: { company: true },
      });
      if (contactForCompany?.company?.name) {
        companyName = contactForCompany.company.name;
      } else {
        const lastLog = await prisma.messageLog.findFirst({
          where: { contact: { phone }, campaign: { companyId: { not: null } } },
          include: { campaign: { include: { company: true } } },
          orderBy: { updatedAt: 'desc' },
        });
        if (lastLog?.campaign?.company?.name) {
          companyName = lastLog.campaign.company.name;
        }
      }
    } catch {}

    const existingContact = await (prisma.contact as any).upsert({
      where: { phone },
      update: { optOut: true, optOutAt: new Date() },
      create: {
        phone,
        name: pushName || null,
        optOut: true,
        optOutAt: new Date(),
      },
    });

    try {
      const currentTags: string[] = existingContact.tags || [];
      if (!currentTags.includes('opt-out')) {
        await (prisma.contact as any).update({
          where: { phone },
          data: { tags: [...currentTags, 'opt-out'] },
        });
      }
    } catch (tagErr: any) {
      console.error(
        `[Webhook] Erro ao adicionar tag opt-out para ${phone}:`,
        tagErr.message
      );
    }

    const confirmMsg = companyName
      ? `✅ Tudo bem! Você foi removido da lista da *${companyName}* e não receberá mais mensagens. Se mudar de ideia, é só responder "quero receber" aqui mesmo! 😊`
      : `✅ Você foi removido da nossa lista de contatos e não receberá mais mensagens. Se mudar de ideia, é só responder "quero receber" aqui mesmo! 😊`;

    await import('@/lib/evolution').then(async ({ evolutionApi }) => {
      await evolutionApi.sendTextMessage(instanceName, phone, confirmMsg);
    });

    console.log(
      `[Webhook] Opt-out automático registrado para ${phone} (palavra-chave: "${messageText}")`
    );
  } catch (optErr: any) {
    console.error(
      `[Webhook] Erro ao registrar opt-out para ${phone}:`,
      optErr.message
    );
  }
}

/**
 * Processa mensagens recebidas em chats diretos que não pertencem a campanhas de aquecimento:
 * atribui resposta à campanha, trata opt-out, entrega gancho pendente ou envia ao chatbot.
 */
export async function handleCampaignReplyOrChatbot(params: {
  phone: string;
  pushName: string | null;
  messageText: string;
  instanceName: string;
}): Promise<void> {
  await attributeCampaignReply(params);

  if (detectOptOutRequest(params.messageText)) {
    await processInboundOptOut(params);
    return;
  }

  await deliverHookReplyOrRouteChatbot(params);
}
