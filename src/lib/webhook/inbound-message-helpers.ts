import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import {
  queueWarmupMessage,
  cancelCampaignWarmupJobs,
} from '@/lib/warmup-queue';
import { redisConnection } from '@/lib/redis';
import { recordChatMessage } from '@/lib/chat-store';
import { handleCampaignReplyOrChatbot } from '@/lib/webhook/campaign-reply-handlers';
import {
  extractRecordBody,
  learnLidMapping,
  matchBrazilianPhone,
  normalizePhone,
} from '@/lib/webhook/jid-phone';
import {
  firstNonEmpty,
  type WebhookMessageContent,
  type WebhookMessageData,
  type WebhookMessageInfo,
} from '@/lib/webhook/types';

export function resolveInboundMessageType(
  msgObj: WebhookMessageContent | Record<string, unknown>
): 'REACTION' | 'STICKER' | 'AUDIO' | 'TEXT' {
  const m = msgObj as WebhookMessageContent;
  if (m.reactionMessage) return 'REACTION';
  if (m.stickerMessage) return 'STICKER';
  if (m.audioMessage) return 'AUDIO';
  return 'TEXT';
}

function findMatchingWarmupCampaign<
  T extends { targetPhone: string; targetPhones: string | null },
>(campaigns: T[], isGroupMessage: boolean, remoteJid: string, phone: string) {
  return (
    campaigns.find((camp) => {
      const target = camp.targetPhone;
      const targetPhones = camp.targetPhones || '';
      if (isGroupMessage) {
        return target === remoteJid || targetPhones.includes(remoteJid);
      }
      if (matchBrazilianPhone(phone, target)) return true;
      return targetPhones.split(',').some((p) => matchBrazilianPhone(phone, p));
    }) ?? null
  );
}

/**
 * Registra resposta de aquecimento (WarmupLog) e agenda continuação rápida, ou delega
 * mensagens diretas para o fluxo de campanha / opt-out / gancho / chatbot.
 */
export async function routeWarmupOrCampaignMessage(params: {
  instanceName: string;
  remoteJid: string;
  phone: string;
  pushName: string | null;
  messageText: string;
  incomingMessageId: string | undefined;
  isGroupMessage: boolean;
  isDirectMessage: boolean;
  isLidMessage: boolean;
  msgObj: WebhookMessageContent | Record<string, unknown>;
}): Promise<void> {
  const {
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
  } = params;

  const instances = await prisma.whatsAppInstance.findMany({
    select: { phone: true },
  });
  const isLocalInstance = instances.some(
    (inst) => inst.phone && matchBrazilianPhone(phone, inst.phone)
  );
  if (isLocalInstance || !messageText) return;

  const runningCampaigns = await prisma.warmupCampaign.findMany({
    where: { sourceInstance: instanceName, status: 'RUNNING' },
  });
  const warmupCampaign = findMatchingWarmupCampaign(
    runningCampaigns,
    isGroupMessage,
    remoteJid,
    phone
  );

  if (warmupCampaign) {
    logger.info(
      `[Webhook] ✅ Resposta de aquecimento de ${phone} (grupo: ${isGroupMessage}) mapeada para campanha ${warmupCampaign.id} (${warmupCampaign.targetPhone})`
    );
    await prisma.warmupLog.create({
      data: {
        campaignId: warmupCampaign.id,
        fromInstance: isGroupMessage ? phone : warmupCampaign.targetPhone,
        toPhone: instanceName,
        message: messageText,
        messageType: resolveInboundMessageType(msgObj),
        status: 'READ',
        delayUsed: 0,
        messageId: incomingMessageId || null,
        senderName: pushName,
      },
    });
    await cancelCampaignWarmupJobs(warmupCampaign.id);
    await queueWarmupMessage(
      {
        campaignId: warmupCampaign.id,
        sourceInstance: warmupCampaign.sourceInstance,
        targetPhone: isGroupMessage ? remoteJid : phone,
        isFirstMessageOfDay: false,
      },
      60000,
      20000
    );
    return;
  }

  if (isDirectMessage || isLidMessage) {
    await handleCampaignReplyOrChatbot({
      phone,
      pushName,
      messageText,
      instanceName,
    });
  }
}

export function parseMessageFlags(
  messageData: WebhookMessageData,
  info: WebhookMessageInfo | undefined
) {
  const key = messageData.key ?? {};
  const meta = info ?? {};
  const isFromMe = [
    key.fromMe,
    messageData.fromMe,
    meta.IsFromMe,
    meta.fromMe,
  ].some((f) => f === true);
  const remoteJid =
    firstNonEmpty([
      meta.Chat,
      meta.Sender,
      key.remoteJid,
      messageData.remoteJid,
      messageData.from,
    ]) ?? '';
  const incomingMessageId =
    firstNonEmpty([meta.ID, meta.id, key.id, messageData.id]) ?? undefined;
  const isGroupMessage = remoteJid.endsWith('@g.us');
  const isLidMessage = remoteJid.endsWith('@lid');
  const isStatusUpdate = remoteJid === 'status@broadcast';
  const isDirectMessage =
    remoteJid.endsWith('@s.whatsapp.net') ||
    (!remoteJid.includes('@') && remoteJid.length >= 8);
  return {
    isFromMe,
    remoteJid,
    incomingMessageId,
    isGroupMessage,
    isDirectMessage,
    isLidMessage,
    isStatusUpdate,
  };
}

export async function isDuplicateInboundMessage(
  incomingMessageId: string | undefined
): Promise<boolean> {
  if (!incomingMessageId) return false;
  try {
    const isFirst = await redisConnection.set(
      `wajato:msg_dedup:${incomingMessageId}`,
      '1',
      'EX',
      60,
      'NX'
    );
    if (!isFirst) {
      logger.info(
        `[Webhook] Mensagem duplicada ignorada (ID: ${incomingMessageId})`
      );
      return true;
    }
  } catch {}
  return false;
}

export function resolveInboundSenderJid(
  info: WebhookMessageInfo | undefined,
  messageData: WebhookMessageData,
  remoteJid: string,
  useDirectAlt: boolean
): { senderJid: string; altJid: string | undefined } {
  const key = messageData.key ?? {};
  const meta = info ?? {};
  const altJid =
    firstNonEmpty([meta.SenderAlt, key.remoteJidAlt, key.participantAlt]) ??
    undefined;
  if (useDirectAlt) {
    const senderJid =
      firstNonEmpty([meta.Sender, key.participant, remoteJid]) ?? remoteJid;
    return { senderJid, altJid };
  }
  const senderJid =
    altJid && altJid.includes('@s.whatsapp.net')
      ? altJid
      : (firstNonEmpty([meta.Sender, remoteJid]) ?? remoteJid);
  return { senderJid, altJid };
}

export function recordInboundChatHistory(params: {
  instanceName: string;
  remoteJid: string;
  info: WebhookMessageInfo | undefined;
  messageData: WebhookMessageData;
  msg: WebhookMessageContent | string | undefined;
  isFromMe: boolean;
  incomingMessageId: string | undefined;
}): void {
  const {
    instanceName,
    remoteJid,
    info,
    messageData,
    msg,
    isFromMe,
    incomingMessageId,
  } = params;
  const rawTs = messageData.messageTimestamp ?? info?.Timestamp ?? 0;
  const recordTimestamp = Number(rawTs);
  const key = messageData.key;
  const phone = remoteJid.endsWith('@s.whatsapp.net')
    ? normalizePhone(remoteJid.split('@')[0])
    : null;
  const pushName = firstNonEmpty([
    info?.PushName,
    info?.pushName,
    messageData.pushName,
  ]);
  void recordChatMessage({
    instanceName,
    remoteJid,
    phone,
    pushName,
    fromMe: isFromMe,
    body: extractRecordBody(msg, messageData),
    messageId: incomingMessageId || null,
    timestamp: recordTimestamp > 0 ? recordTimestamp : undefined,
  });

  learnLidMapping(remoteJid, key?.remoteJidAlt ?? key?.participantAlt);
}
