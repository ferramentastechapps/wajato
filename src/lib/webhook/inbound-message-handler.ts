import { logger } from '@/lib/logger';
import { clearChipUnrepliedPausedAt } from '@/lib/chip-protection-telemetry';
import { notifyNewInboundMessage } from '@/lib/push';
import { prisma } from '@/lib/prisma';
import { lidResolver } from '@/lib/lid-resolver';
import {
  handleOutgoingFromMe,
  saveStatusBroadcastUpdate,
  upsertInboundContact,
} from '@/lib/webhook/contact-status-sync';
import {
  isDuplicateInboundMessage,
  parseMessageFlags,
  recordInboundChatHistory,
  resolveInboundSenderJid,
  routeWarmupOrCampaignMessage,
} from '@/lib/webhook/inbound-message-helpers';
import {
  extractMessageText,
  extractMessagesArray,
  extractPushName,
  resolvePhoneFromJid,
  resolveWebhookInstanceName,
} from '@/lib/webhook/jid-phone';
import {
  toWebhookErrMeta,
  type WebhookMessageData,
  type WebhookPayload,
  type WebhookPayloadData,
} from '@/lib/webhook/types';

async function resetUnrepliedCount(instanceName: string): Promise<void> {
  try {
    await prisma.whatsAppInstance.updateMany({
      where: { name: instanceName },
      data: { unrepliedMsgCount: 0 },
    });
    await clearChipUnrepliedPausedAt(instanceName);
  } catch (err: unknown) {
    logger.error(
      `[Webhook] Erro ao resetar unrepliedMsgCount para ${instanceName}`,
      toWebhookErrMeta(err)
    );
  }
}

function shouldRecordHistory(
  instanceName: string | undefined,
  flags: ReturnType<typeof parseMessageFlags>
): instanceName is string {
  return Boolean(
    instanceName &&
    flags.remoteJid &&
    !flags.isStatusUpdate &&
    (flags.isDirectMessage || flags.isLidMessage || flags.isGroupMessage)
  );
}

function shouldProcessIncoming(
  instanceName: string | undefined,
  flags: ReturnType<typeof parseMessageFlags>
): instanceName is string {
  return Boolean(
    !flags.isFromMe &&
    flags.remoteJid &&
    instanceName &&
    (flags.isDirectMessage ||
      flags.isLidMessage ||
      flags.isGroupMessage ||
      flags.isStatusUpdate)
  );
}

async function dispatchVerifiedInboundMessage(params: {
  instanceName: string;
  flags: ReturnType<typeof parseMessageFlags>;
  info: WebhookMessageData['Info'];
  msg: WebhookMessageData['Message'];
  messageData: WebhookMessageData;
  data: WebhookPayloadData | undefined;
  payload: WebhookPayload;
}): Promise<void> {
  const { instanceName, flags, info, msg, messageData, data, payload } = params;
  const {
    remoteJid,
    incomingMessageId,
    isGroupMessage,
    isDirectMessage,
    isLidMessage,
    isStatusUpdate,
  } = flags;
  const { senderJid, altJid } = resolveInboundSenderJid(
    info,
    messageData,
    remoteJid,
    isGroupMessage || isStatusUpdate
  );
  const phone = resolvePhoneFromJid(senderJid);
  if (isLidMessage && altJid) lidResolver.addMapping(remoteJid, altJid);

  await resetUnrepliedCount(instanceName);
  const messageText = extractMessageText(msg, messageData);
  const pushName = extractPushName(info, messageData, data, payload);

  logger.info(
    `[Webhook Debug] Mensagem de ${phone} (isFromMe:${flags.isFromMe}, grupo:${isGroupMessage}, status:${isStatusUpdate}): "${messageText}" pushName:"${pushName}"`
  );

  if (isStatusUpdate) {
    await saveStatusBroadcastUpdate({
      instanceName,
      senderJid,
      phone,
      pushName,
      messageText,
      messageData,
      incomingMessageId,
    });
    return;
  }

  if ((isDirectMessage || isLidMessage) && phone) {
    await upsertInboundContact({ phone, pushName, instanceName, messageText });
    if (!flags.isFromMe && messageText) {
      await notifyNewInboundMessage({
        instanceName: instanceName || 'unknown',
        phone,
        pushName,
        body: messageText,
      });
    }
  }
  if (!messageText && !isGroupMessage) return;

  const msgObj = msg && typeof msg === 'object' ? msg : {};
  await routeWarmupOrCampaignMessage({
    instanceName,
    remoteJid,
    phone,
    pushName,
    messageText,
    incomingMessageId,
    isGroupMessage,
    isDirectMessage,
    isLidMessage,
    msgObj,
  });
}

async function processSingleInboundMessage(
  messageData: WebhookMessageData,
  instanceName: string | undefined,
  data: WebhookPayloadData | undefined,
  payload: WebhookPayload
): Promise<void> {
  const info = messageData.Info || messageData.info;
  const msg = messageData.Message || messageData.message;
  const flags = parseMessageFlags(messageData, info);
  const { isFromMe, remoteJid, incomingMessageId } = flags;

  logger.info(
    `[Webhook Details] isFromMe:${isFromMe}, remoteJid:${remoteJid}, isDirect:${flags.isDirectMessage}, isLid:${flags.isLidMessage}, isGroup:${flags.isGroupMessage}, instanceName:${instanceName}`
  );

  if (shouldRecordHistory(instanceName, flags)) {
    recordInboundChatHistory({
      instanceName,
      remoteJid,
      info,
      messageData,
      msg,
      isFromMe,
      incomingMessageId,
    });
  }

  const isDirectOrLid = flags.isDirectMessage || flags.isLidMessage;
  if (isFromMe && remoteJid && isDirectOrLid && instanceName) {
    await handleOutgoingFromMe({ messageData, remoteJid, incomingMessageId });
    return;
  }

  if (!shouldProcessIncoming(instanceName, flags)) return;
  if (await isDuplicateInboundMessage(incomingMessageId)) return;

  await dispatchVerifiedInboundMessage({
    instanceName,
    flags,
    info,
    msg,
    messageData,
    data,
    payload,
  });
}

/**
 * Processa eventos `MESSAGES_UPSERT` / `MESSAGE` recebidos da Evolution API.
 */
export async function handleMessagesUpsertEvent(
  payload: WebhookPayload,
  data?: WebhookPayloadData
): Promise<void> {
  const messagesArray = extractMessagesArray(data);
  const instanceName = await resolveWebhookInstanceName(payload, data);

  logger.info(
    `[Webhook Debug] MESSAGES_UPSERT - instance: ${instanceName}, mensagens: ${messagesArray.length}`,
    { payload }
  );

  for (const messageData of messagesArray) {
    await processSingleInboundMessage(messageData, instanceName, data, payload);
  }
}
