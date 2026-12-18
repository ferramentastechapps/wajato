import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { sentMessagesCache } from '@/lib/sent-messages-cache';
import { resolvePhoneFromJid } from '@/lib/webhook/jid-phone';
import {
  toWebhookErrMeta,
  type WebhookMessageContent,
  type WebhookMessageData,
} from '@/lib/webhook/types';

function extractStatusBroadcastMedia(
  messageObj: WebhookMessageContent | Record<string, unknown> | undefined,
  baseText: string,
  instanceName: string,
  incomingMessageId: string | undefined
): { mediaType: string; content: string; mediaUrl: string | null } {
  const mediaBase = `/api/chat/media?instanceName=${instanceName}&messageId=${incomingMessageId}&fromMe=false&remoteJid=status@broadcast`;
  const obj = messageObj as WebhookMessageContent | undefined;
  if (obj?.imageMessage) {
    return {
      mediaType: 'image',
      content: obj.imageMessage.caption || '',
      mediaUrl: mediaBase,
    };
  }
  if (obj?.videoMessage) {
    return {
      mediaType: 'video',
      content: obj.videoMessage.caption || '',
      mediaUrl: mediaBase,
    };
  }
  if (obj?.audioMessage) {
    return { mediaType: 'audio', content: baseText, mediaUrl: mediaBase };
  }
  return { mediaType: 'text', content: baseText, mediaUrl: null };
}

/**
 * Salva atualização de Status do WhatsApp (status@broadcast).
 */
export async function saveStatusBroadcastUpdate(params: {
  instanceName: string;
  senderJid: string;
  phone: string;
  pushName: string | null;
  messageText: string;
  messageData: WebhookMessageData;
  incomingMessageId: string | undefined;
}): Promise<void> {
  const {
    instanceName,
    senderJid,
    phone,
    pushName,
    messageText,
    messageData,
    incomingMessageId,
  } = params;
  try {
    const rawMsg =
      typeof messageData.message === 'object' ? messageData.message : undefined;
    const { mediaType, content, mediaUrl } = extractStatusBroadcastMedia(
      rawMsg,
      messageText || '',
      instanceName,
      incomingMessageId
    );

    await prisma.whatsAppStatus.create({
      data: {
        instanceName,
        senderJid,
        senderName: pushName || phone,
        mediaType,
        content,
        mediaUrl,
      },
    });
    logger.info(
      `[Webhook] Novo status de ${pushName || phone} salvo para a instância ${instanceName}`
    );
  } catch (err: unknown) {
    logger.error(
      '[Webhook] Erro ao processar atualização de status',
      toWebhookErrMeta(err)
    );
  }
}

async function resolveAssignedCompanyId(
  instanceName: string
): Promise<string | null> {
  if (instanceName) {
    const instRecord = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
      select: { companyId: true },
    });
    if (instRecord?.companyId) return instRecord.companyId;
  }
  const defaultComp = await prisma.company.findFirst({
    where: { isDefault: true },
    select: { id: true },
  });
  return defaultComp?.id || null;
}

/**
 * Cadastra ou atualiza o contato no banco local com isolamento por empresa.
 */
export async function upsertInboundContact(params: {
  phone: string;
  pushName: string | null;
  instanceName: string;
}): Promise<void> {
  const { phone, pushName, instanceName } = params;
  try {
    const assignedCompanyId = await resolveAssignedCompanyId(instanceName);
    const validName =
      pushName && !pushName.includes('@') ? pushName.trim() : null;
    const contact = await prisma.contact.findUnique({ where: { phone } });

    if (!contact) {
      await prisma.contact.create({
        data: {
          phone,
          name: validName,
          companyId: assignedCompanyId,
          preferredInstanceName: instanceName || null,
          tags: ['inbound', 'whatsapp'],
        },
      });
      logger.info(
        `[Webhook] Contato ${phone} cadastrado automaticamente (empresa: ${assignedCompanyId}, chip: ${instanceName}, nome: ${validName || 'Sem nome'})`
      );
      return;
    }

    const dataToUpdate: {
      name?: string;
      companyId?: string;
      preferredInstanceName?: string;
    } = {};
    if (!contact.name && validName) dataToUpdate.name = validName;
    if (!contact.companyId && assignedCompanyId) {
      dataToUpdate.companyId = assignedCompanyId;
    }
    if (instanceName && contact.preferredInstanceName !== instanceName) {
      dataToUpdate.preferredInstanceName = instanceName;
    }
    if (Object.keys(dataToUpdate).length > 0) {
      await prisma.contact.update({
        where: { id: contact.id },
        data: dataToUpdate,
      });
      logger.info(`[Webhook] Contato ${phone} atualizado`, dataToUpdate);
    }
  } catch (err: unknown) {
    logger.error(
      `[Webhook] Erro ao cadastrar/atualizar contato ${phone}`,
      toWebhookErrMeta(err)
    );
  }
}

/**
 * Trata mensagens enviadas pela própria instância (`fromMe = true`):
 * pausa o chatbot por 30m quando a interação foi manual.
 */
export async function handleOutgoingFromMe(params: {
  messageData: WebhookMessageData;
  remoteJid: string;
  incomingMessageId: string | undefined;
}): Promise<void> {
  const { messageData, remoteJid, incomingMessageId } = params;
  const altJid =
    messageData?.key?.remoteJidAlt || messageData?.key?.participantAlt;
  const senderJid =
    altJid && altJid.includes('@s.whatsapp.net') ? altJid : remoteJid;
  const phone = resolvePhoneFromJid(senderJid);

  const isSystem = incomingMessageId
    ? await sentMessagesCache.has(incomingMessageId)
    : false;
  if (!isSystem) {
    const pausedUntil = new Date(Date.now() + 30 * 60 * 1000);
    try {
      await prisma.contact.upsert({
        where: { phone },
        update: { chatbotPausedUntil: pausedUntil },
        create: { phone, name: `+${phone}`, chatbotPausedUntil: pausedUntil },
      });
      logger.info(
        `[Webhook] Chatbot pausado para ${phone} até ${pausedUntil.toISOString()} devido a resposta manual.`
      );
    } catch (err: unknown) {
      logger.error(
        `[Webhook] Erro ao pausar chatbot para ${phone}`,
        toWebhookErrMeta(err)
      );
    }
  } else if (incomingMessageId) {
    await sentMessagesCache.delete(incomingMessageId);
  }
}
