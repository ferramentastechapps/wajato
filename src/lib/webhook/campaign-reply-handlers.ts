import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { detectOptOutRequest } from '@/lib/opt-out';
import { cancelTemplateDownloadCheck } from '@/lib/template-followup-queue';
import { attributeCampaignReply } from '@/lib/webhook/owner-alert-attribution';
import { deliverHookReplyOrRouteChatbot } from '@/lib/webhook/hook-reply-delivery';
import { toWebhookErrMeta } from '@/lib/webhook/types';

async function resolveCompanyNameForOptOut(phone: string): Promise<string> {
  try {
    const contactForCompany = await prisma.contact.findUnique({
      where: { phone },
      include: { company: true },
    });
    if (contactForCompany?.company?.name) {
      return contactForCompany.company.name;
    }
    const lastLog = await prisma.messageLog.findFirst({
      where: { contact: { phone }, campaign: { companyId: { not: null } } },
      include: { campaign: { include: { company: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    return lastLog?.campaign?.company?.name ?? '';
  } catch {
    return '';
  }
}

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
    const companyName = await resolveCompanyNameForOptOut(phone);

    const existingContact = await prisma.contact.upsert({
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
      const currentTags = existingContact.tags || [];
      if (!currentTags.includes('opt-out')) {
        await prisma.contact.update({
          where: { phone },
          data: { tags: [...currentTags, 'opt-out'] },
        });
      }
    } catch (tagErr: unknown) {
      logger.error(
        `[Webhook] Erro ao adicionar tag opt-out para ${phone}`,
        toWebhookErrMeta(tagErr)
      );
    }

    const confirmMsg = companyName
      ? `✅ Tudo bem! Você foi removido da lista da *${companyName}* e não receberá mais mensagens. Se mudar de ideia, é só responder "quero receber" aqui mesmo! 😊`
      : `✅ Você foi removido da nossa lista de contatos e não receberá mais mensagens. Se mudar de ideia, é só responder "quero receber" aqui mesmo! 😊`;

    await import('@/lib/evolution').then(async ({ evolutionApi }) => {
      await evolutionApi.sendTextMessage(instanceName, phone, confirmMsg);
    });

    logger.info(
      `[Webhook] Opt-out automático registrado para ${phone} (palavra-chave: "${messageText}")`
    );
  } catch (optErr: unknown) {
    logger.error(
      `[Webhook] Erro ao registrar opt-out para ${phone}`,
      toWebhookErrMeta(optErr)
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
  await cancelTemplateDownloadCheck(params.phone);
  await attributeCampaignReply(params);

  if (detectOptOutRequest(params.messageText)) {
    await processInboundOptOut(params);
    return;
  }

  await deliverHookReplyOrRouteChatbot(params);
}
