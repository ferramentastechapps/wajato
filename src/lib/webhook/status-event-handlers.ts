import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { recordChipReadEngagement } from '@/lib/chip-router';
import {
  parseGoReceiptState,
  extractReceiptMessageIds,
  mapBaileysAckStatus,
  shouldAdvanceStatus,
} from '@/lib/message-status';
import { resolvePhoneFromJid } from '@/lib/webhook/jid-phone';
import { saveChipDisconnectionAnalysis } from '@/lib/chip-disconnection-analysis';
import {
  firstNonEmpty,
  toWebhookErrMeta,
  type WebhookPayload,
  type WebhookPayloadData,
} from '@/lib/webhook/types';

function buildHookReceiptUpdate(
  targetStatus: 'DELIVERED' | 'READ' | 'FAILED',
  log: { deliveredAt: Date | null; readAt: Date | null }
): { deliveredAt?: Date; readAt?: Date } | null {
  if (targetStatus === 'FAILED') return null;
  const updateData: { deliveredAt?: Date; readAt?: Date } = {};
  if (targetStatus === 'DELIVERED') {
    if (!log.deliveredAt) updateData.deliveredAt = new Date();
  } else {
    if (!log.readAt) updateData.readAt = new Date();
    if (!log.deliveredAt) updateData.deliveredAt = new Date();
  }
  return updateData.deliveredAt || updateData.readAt ? updateData : null;
}

function buildMessageLogStatusUpdate(
  targetStatus: 'DELIVERED' | 'READ' | 'FAILED',
  log: { deliveredAt: Date | null; readAt: Date | null }
): {
  status: 'DELIVERED' | 'READ' | 'FAILED';
  deliveredAt?: Date;
  readAt?: Date;
  error?: string;
} {
  const updateData: {
    status: 'DELIVERED' | 'READ' | 'FAILED';
    deliveredAt?: Date;
    readAt?: Date;
    error?: string;
  } = { status: targetStatus };

  if (targetStatus === 'DELIVERED') {
    updateData.deliveredAt = log.deliveredAt || new Date();
  } else if (targetStatus === 'READ') {
    updateData.readAt = log.readAt || new Date();
    if (!log.deliveredAt) updateData.deliveredAt = new Date();
  } else {
    updateData.error = 'Erro de entrega reportado pelo WhatsApp';
  }
  return updateData;
}

export async function resolveWebhookInstanceName(
  payload: WebhookPayload,
  data?: WebhookPayloadData
): Promise<string | null> {
  const direct = firstNonEmpty([
    payload.instanceName,
    data?.instanceName,
    payload.instance,
    data?.instance,
    payload.name,
    data?.name,
  ]);
  if (direct) return direct;
  if (!payload.instanceId) return null;
  try {
    const inst = await prisma.whatsAppInstance.findFirst({
      where: {
        OR: [{ id: payload.instanceId }, { name: payload.instanceId }],
      },
      select: { name: true },
    });
    return inst?.name ?? null;
  } catch {
    return null;
  }
}

async function applyReceiptToMessageLog(
  log: {
    id: string;
    status: string;
    hookStatus: string | null;
    messageId: string | null;
    hookMessageId: string | null;
    deliveredAt: Date | null;
    readAt: Date | null;
  },
  rawId: string,
  receiptTarget: 'DELIVERED' | 'READ' | 'FAILED',
  receiptInstanceName: string | null
): Promise<void> {
  const isPendingHookMatch =
    log.hookMessageId === rawId &&
    log.messageId !== rawId &&
    log.status === 'PENDING' &&
    log.hookStatus === 'SENT';

  if (isPendingHookMatch) {
    const hookUpdate = buildHookReceiptUpdate(receiptTarget, log);
    if (!hookUpdate) return;
    await prisma.messageLog.update({
      where: { id: log.id },
      data: hookUpdate,
    });
    logger.info(
      `[Webhook] Hook Receipt ${receiptTarget} -> MessageLog ${log.id} (hookMsgId: ${rawId})`
    );
    if (receiptTarget === 'READ' && receiptInstanceName) {
      recordChipReadEngagement(receiptInstanceName).catch(() => {});
    }
    return;
  }

  if (!shouldAdvanceStatus(log.status, receiptTarget)) return;
  await prisma.messageLog.update({
    where: { id: log.id },
    data: buildMessageLogStatusUpdate(receiptTarget, log),
  });
  logger.info(
    `[Webhook] Receipt ${receiptTarget} -> MessageLog ${log.id} (msgId: ${rawId})`
  );
  if (receiptTarget === 'READ' && receiptInstanceName) {
    recordChipReadEngagement(receiptInstanceName).catch(() => {});
  }
}

async function applyGoReceiptToSingleId(
  rawId: string,
  receiptTarget: 'DELIVERED' | 'READ' | 'FAILED',
  receiptInstanceName: string | null
): Promise<void> {
  try {
    const log = await prisma.messageLog.findFirst({
      where: { OR: [{ messageId: rawId }, { hookMessageId: rawId }] },
    });
    if (log) {
      await applyReceiptToMessageLog(
        log,
        rawId,
        receiptTarget,
        receiptInstanceName
      );
      return;
    }

    const warmupLog = await prisma.warmupLog.findFirst({
      where: { messageId: rawId },
    });
    if (warmupLog && shouldAdvanceStatus(warmupLog.status, receiptTarget)) {
      await prisma.warmupLog.update({
        where: { id: warmupLog.id },
        data: { status: receiptTarget },
      });
    }
  } catch (receiptErr: unknown) {
    logger.error(
      '[Webhook] Erro ao processar Receipt',
      toWebhookErrMeta(receiptErr)
    );
  }
}

/**
 * Processa evento `RECEIPT` (Evolution Go / whatsmeow): confirmação de entrega e leitura.
 */
export async function handleGoReceiptEvent(
  payload: WebhookPayload,
  data?: WebhookPayloadData
): Promise<void> {
  const receiptTarget = parseGoReceiptState(
    payload.state || data?.Type || data?.type
  );
  const rawIds = extractReceiptMessageIds(data);
  if (!receiptTarget || rawIds.length === 0) return;

  const receiptInstanceName = await resolveWebhookInstanceName(payload, data);
  for (const rawId of rawIds) {
    await applyGoReceiptToSingleId(rawId, receiptTarget, receiptInstanceName);
  }
}

async function logWarmupReadIfApplicable(
  updatedMessageId: string | undefined,
  status: string | number
): Promise<void> {
  if (!updatedMessageId) return;
  try {
    const warmupLog = await prisma.warmupLog.findFirst({
      where: { messageId: updatedMessageId },
    });
    if (warmupLog && (status === 3 || status === 'READ')) {
      logger.info(`[Webhook] WarmupLog ${warmupLog.id} lido pelo destinatário`);
    }
  } catch {}
}

async function findMessageLogForUpdate(
  updatedMessageId: string | undefined,
  phone: string
) {
  if (updatedMessageId) {
    const byId = await prisma.messageLog.findFirst({
      where: {
        OR: [
          { messageId: updatedMessageId },
          { hookMessageId: updatedMessageId },
        ],
      },
    });
    if (byId) return { log: byId, matchedById: true };
  }
  const contact = await prisma.contact.findUnique({ where: { phone } });
  if (!contact) return { log: null, matchedById: false };
  const byContact = await prisma.messageLog.findFirst({
    where: {
      contactId: contact.id,
      status: { in: ['PENDING', 'SENT', 'DELIVERED'] },
    },
    orderBy: { updatedAt: 'desc' },
  });
  return { log: byContact, matchedById: false };
}

function extractUpdateEventFields(data?: WebhookPayloadData) {
  const d = data ?? {};
  const msgData = d.message ?? d;
  const status = d.status ?? msgData.status;
  const remoteJid = d.key?.remoteJid ?? msgData.key?.remoteJid;
  const updatedMessageId = d.key?.id ?? msgData.key?.id;
  return { status, remoteJid, updatedMessageId };
}

/**
 * Processa eventos `MESSAGES_UPDATE` / `SEND_MESSAGE`: atualização de ACK de entrega/leitura.
 */
export async function handleMessagesUpdateEvent(
  payload: WebhookPayload,
  data?: WebhookPayloadData
): Promise<void> {
  const { status, remoteJid, updatedMessageId } =
    extractUpdateEventFields(data);
  if (!remoteJid || !status) return;

  const phone = resolvePhoneFromJid(remoteJid);
  logger.info(
    `[Webhook] Status update para ${phone}: ${status} | msgId: ${updatedMessageId}`
  );

  await logWarmupReadIfApplicable(updatedMessageId, status);

  const { log, matchedById } = await findMessageLogForUpdate(
    updatedMessageId,
    phone
  );
  if (!log) return;

  const mapped = mapBaileysAckStatus(status);
  if (!mapped) return;

  const isPendingHookUpdate =
    log.status === 'PENDING' &&
    log.hookStatus === 'SENT' &&
    (!updatedMessageId || log.messageId !== updatedMessageId);

  if (isPendingHookUpdate) {
    const hookUpdate = buildHookReceiptUpdate(mapped, log);
    if (!hookUpdate) return;
    if (mapped === 'READ') {
      const instanceName = await resolveWebhookInstanceName(payload, data);
      if (instanceName) recordChipReadEngagement(instanceName).catch(() => {});
    }
    await prisma.messageLog.update({ where: { id: log.id }, data: hookUpdate });
    logger.info(
      `[Webhook] Hook MessageLog ${log.id} -> ${mapped} (hookMsgId: ${updatedMessageId})`
    );
    return;
  }

  if (mapped === 'FAILED' && !matchedById) return;
  if (!shouldAdvanceStatus(log.status, mapped)) return;

  const updateData = buildMessageLogStatusUpdate(mapped, log);
  if (mapped === 'READ') {
    const instanceName = await resolveWebhookInstanceName(payload, data);
    if (instanceName) recordChipReadEngagement(instanceName).catch(() => {});
  }

  await prisma.messageLog.update({ where: { id: log.id }, data: updateData });
  logger.info(
    `[Webhook] MessageLog ${log.id} -> ${mapped} (msgId: ${updatedMessageId})`
  );
}

function resolveDbConnectionStatus(state: string): string {
  if (state === 'open') return 'CONNECTED';
  if (state === 'connecting') return 'INITIALIZING';
  return 'DISCONNECTED';
}

function resolveConnectionState(
  eventUpper: string,
  data?: WebhookPayloadData
): string | undefined {
  if (eventUpper === 'CONNECTED') return 'open';
  // Evolution Go dispara Disconnected logo antes de tentar reconexão automática;
  // marca como INITIALIZING para que o InstanceHealer só alerte se continuar fora.
  if (eventUpper === 'DISCONNECTED') return 'connecting';
  return (
    firstNonEmpty([
      data?.state,
      typeof data?.status === 'string' ? data.status : undefined,
    ]) ?? undefined
  );
}

function buildConnectionUpdateFields(
  dbStatus: string,
  phone: string | null,
  profileName: string | null,
  profilePicUrl: string | null
) {
  return {
    status: dbStatus,
    qrCode: dbStatus === 'CONNECTED' ? null : undefined,
    phone: phone || undefined,
    profileName: profileName || undefined,
    profilePicUrl: profilePicUrl || undefined,
    updatedAt: new Date(),
  };
}

function buildConnectionInstanceFields(
  dbStatus: string,
  data?: WebhookPayloadData
) {
  const d = data ?? {};
  const me = d.me ?? {};
  const jid = firstNonEmpty([d.jid, me.id, me.jid, d.ownerJid]);
  const phone = jid ? jid.split(':')[0].split('@')[0] : null;
  const profileName = firstNonEmpty([d.profileName, me.name]);
  const profilePicUrl = d.profilePicUrl || null;
  return {
    phone,
    profileName,
    profilePicUrl,
    updateFields: buildConnectionUpdateFields(
      dbStatus,
      phone,
      profileName,
      profilePicUrl
    ),
    createFields: {
      status: dbStatus,
      phone,
      profileName,
      profilePicUrl,
      updatedAt: new Date(),
    },
  };
}

/**
 * Processa eventos `CONNECTION_UPDATE` / `CONNECTED` / `DISCONNECTED`.
 */
export async function handleConnectionUpdateEvent(
  eventUpper: string,
  payload: WebhookPayload,
  data?: WebhookPayloadData
): Promise<void> {
  const state = resolveConnectionState(eventUpper, data);
  const instanceName = await resolveWebhookInstanceName(payload, data);
  if (!instanceName || !state) return;

  const previous = await prisma.whatsAppInstance.findUnique({
    where: { name: instanceName },
    select: { status: true },
  });
  const rawDbStatus = resolveDbConnectionStatus(state);
  // Não regride chip já DISCONNECTED para INITIALIZING em novos eventos Disconnected/connecting;
  // evita ciclo infinito de alertas no InstanceHealer.
  const dbStatus =
    previous?.status === 'DISCONNECTED' && rawDbStatus === 'INITIALIZING'
      ? 'DISCONNECTED'
      : rawDbStatus;
  const { phone, profileName, updateFields, createFields } =
    buildConnectionInstanceFields(dbStatus, data);

  await prisma.whatsAppInstance.upsert({
    where: { name: instanceName },
    update: updateFields,
    create: { name: instanceName, ...createFields },
  });
  if (dbStatus === 'DISCONNECTED' && previous?.status !== 'DISCONNECTED') {
    await saveChipDisconnectionAnalysis(instanceName);
  }
  logger.info(
    `[Webhook] Conexão ${instanceName} -> ${dbStatus}. Fone: ${phone}, Perfil: ${profileName}`
  );
}

/**
 * Processa eventos `QRTIMEOUT` / `LOGGEDOUT` (marca instância como desconectada e limpa QR).
 */
export async function handleQrTimeoutOrLogoutEvent(
  eventUpper: string,
  payload: WebhookPayload,
  data?: WebhookPayloadData
): Promise<void> {
  const instanceName = await resolveWebhookInstanceName(payload, data);
  if (!instanceName) return;

  const previous = await prisma.whatsAppInstance.findUnique({
    where: { name: instanceName },
    select: { status: true },
  });
  await prisma.whatsAppInstance
    .update({
      where: { name: instanceName },
      data: {
        status: 'DISCONNECTED',
        qrCode: null,
        updatedAt: new Date(),
      },
    })
    .catch(() => {});
  if (previous?.status !== 'DISCONNECTED') {
    await saveChipDisconnectionAnalysis(instanceName);
  }

  logger.info(
    `[Webhook] ${eventUpper} ${instanceName} -> DISCONNECTED (evita loop infinito)`
  );
}
