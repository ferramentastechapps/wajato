import { prisma } from '@/lib/prisma';
import { recordChipReadEngagement } from '@/lib/chip-router';
import {
  parseGoReceiptState,
  extractReceiptMessageIds,
  mapBaileysAckStatus,
  shouldAdvanceStatus,
} from '@/lib/message-status';
import { resolvePhoneFromJid } from '@/lib/webhook/jid-phone';

/**
 * Monta o payload de atualização de status e timestamps para `MessageLog`.
 */
function buildMessageLogStatusUpdate(
  targetStatus: 'DELIVERED' | 'READ' | 'FAILED',
  log: { deliveredAt: Date | null; readAt: Date | null }
): Record<string, any> {
  const updateData: Record<string, any> = { status: targetStatus };
  if (targetStatus === 'DELIVERED') {
    updateData.deliveredAt = log.deliveredAt || new Date();
  } else if (targetStatus === 'READ') {
    updateData.readAt = log.readAt || new Date();
    if (!log.deliveredAt) updateData.deliveredAt = new Date(); // lido implica entregue
  } else if (targetStatus === 'FAILED') {
    updateData.error = 'Erro de entrega reportado pelo WhatsApp';
  }
  return updateData;
}

/**
 * Processa evento `RECEIPT` (Evolution Go / whatsmeow): confirmação de entrega e leitura.
 */
export async function handleGoReceiptEvent(
  payload: any,
  data: any
): Promise<void> {
  const receiptTarget = parseGoReceiptState(
    (payload as any)?.state || data?.Type || data?.type
  );
  const rawIds = extractReceiptMessageIds(data);
  if (!receiptTarget || rawIds.length === 0) return;

  let receiptInstanceName: string | null =
    payload.instance || payload.instanceName || data?.instance || null;
  if (!receiptInstanceName && payload.instanceId) {
    try {
      const inst = await prisma.whatsAppInstance.findFirst({
        where: {
          OR: [{ id: payload.instanceId }, { name: payload.instanceId }],
        },
        select: { name: true },
      });
      if (inst?.name) receiptInstanceName = inst.name;
    } catch {}
  }

  for (const rawId of rawIds) {
    try {
      const log = await prisma.messageLog.findFirst({
        where: { messageId: rawId },
      });
      if (log) {
        if (shouldAdvanceStatus(log.status, receiptTarget)) {
          const updateData = buildMessageLogStatusUpdate(receiptTarget, log);
          await prisma.messageLog.update({
            where: { id: log.id },
            data: updateData,
          });
          console.log(
            `[Webhook] Receipt ${receiptTarget} -> MessageLog ${log.id} (msgId: ${rawId})`
          );
          if (receiptTarget === 'READ' && receiptInstanceName) {
            recordChipReadEngagement(receiptInstanceName).catch(() => {});
          }
        }
      } else {
        const warmupLog = await prisma.warmupLog.findFirst({
          where: { messageId: rawId },
        });
        if (warmupLog && shouldAdvanceStatus(warmupLog.status, receiptTarget)) {
          await prisma.warmupLog.update({
            where: { id: warmupLog.id },
            data: { status: receiptTarget },
          });
        }
      }
    } catch (receiptErr: any) {
      console.error(
        '[Webhook] Erro ao processar Receipt:',
        receiptErr?.message
      );
    }
  }
}

/**
 * Processa eventos `MESSAGES_UPDATE` / `SEND_MESSAGE`: atualização de ACK de entrega/leitura.
 */
export async function handleMessagesUpdateEvent(
  payload: any,
  data: any
): Promise<void> {
  const messageData = data?.message || data;
  const status = data?.status || messageData?.status;
  const remoteJid = data?.key?.remoteJid || messageData?.key?.remoteJid;
  const updatedMessageId = data?.key?.id || messageData?.key?.id;

  if (!remoteJid || !status) return;

  const phone = resolvePhoneFromJid(remoteJid);
  console.log(
    `[Webhook] Status update para ${phone}: ${status} | msgId: ${updatedMessageId}`
  );

  if (updatedMessageId) {
    try {
      const warmupLog = await prisma.warmupLog.findFirst({
        where: { messageId: updatedMessageId },
      });
      if (warmupLog && (status === 3 || status === 'READ')) {
        console.log(
          `[Webhook] WarmupLog ${warmupLog.id} lido pelo destinatário`
        );
      }
    } catch {}
  }

  let log: any = null;
  let matchedById = false;
  if (updatedMessageId) {
    log = await prisma.messageLog.findFirst({
      where: { messageId: updatedMessageId },
    });
    matchedById = Boolean(log);
  }
  if (!log) {
    const contact = await prisma.contact.findUnique({ where: { phone } });
    if (contact) {
      log = await prisma.messageLog.findFirst({
        where: {
          contactId: contact.id,
          status: { in: ['PENDING', 'SENT', 'DELIVERED'] },
        },
        orderBy: { updatedAt: 'desc' },
      });
    }
  }

  if (!log) return;

  const mapped = mapBaileysAckStatus(status);
  if (
    mapped &&
    (mapped !== 'FAILED' || matchedById) &&
    shouldAdvanceStatus(log.status, mapped)
  ) {
    const updateData = buildMessageLogStatusUpdate(mapped, log);
    if (mapped === 'READ') {
      const instanceName = payload.instance || data?.instance;
      if (instanceName) {
        recordChipReadEngagement(instanceName).catch(() => {});
      }
    }

    await prisma.messageLog.update({ where: { id: log.id }, data: updateData });
    console.log(
      `[Webhook] MessageLog ${log.id} -> ${mapped} (msgId: ${updatedMessageId})`
    );
  }
}

/**
 * Processa eventos `CONNECTION_UPDATE` / `CONNECTED` / `DISCONNECTED`.
 */
export async function handleConnectionUpdateEvent(
  eventUpper: string,
  payload: any,
  data: any
): Promise<void> {
  const state =
    eventUpper === 'CONNECTED'
      ? 'open'
      : eventUpper === 'DISCONNECTED'
        ? 'close'
        : data?.state;
  const instanceName = data?.instance || payload.instance;

  if (!instanceName || !state) return;

  let dbStatus = 'DISCONNECTED';
  if (state === 'open') dbStatus = 'CONNECTED';
  else if (state === 'connecting') dbStatus = 'INITIALIZING';

  const jid = data?.jid || data?.me?.id || data?.me?.jid || data?.ownerJid;
  let phone = null;
  if (jid) phone = jid.split(':')[0].split('@')[0];

  const profileName = data?.profileName || data?.me?.name || null;
  const profilePicUrl = data?.profilePicUrl || null;

  await prisma.whatsAppInstance.upsert({
    where: { name: instanceName },
    update: {
      status: dbStatus,
      qrCode: dbStatus === 'CONNECTED' ? null : undefined,
      phone: phone || undefined,
      profileName: profileName || undefined,
      profilePicUrl: profilePicUrl || undefined,
      updatedAt: new Date(),
    },
    create: {
      name: instanceName,
      status: dbStatus,
      phone: phone || null,
      profileName: profileName || null,
      profilePicUrl: profilePicUrl || null,
      updatedAt: new Date(),
    },
  });
  console.log(
    `[Webhook] Conexão ${instanceName} -> ${dbStatus}. Fone: ${phone}, Perfil: ${profileName}`
  );
}

/**
 * Processa eventos `QRTIMEOUT` / `LOGGEDOUT` (marca instância como desconectada e limpa QR).
 */
export async function handleQrTimeoutOrLogoutEvent(
  eventUpper: string,
  payload: any,
  data: any
): Promise<void> {
  const instanceName =
    data?.instance || payload.instance || payload.instanceName;
  if (!instanceName) return;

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

  console.log(
    `[Webhook] ${eventUpper} ${instanceName} -> DISCONNECTED (evita loop infinito)`
  );
}
