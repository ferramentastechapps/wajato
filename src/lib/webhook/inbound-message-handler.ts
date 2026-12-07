import { prisma } from '@/lib/prisma';
import {
  queueWarmupMessage,
  cancelCampaignWarmupJobs,
} from '@/lib/warmup-queue';
import { lidResolver } from '@/lib/lid-resolver';
import { redisConnection } from '@/lib/redis';
import { recordChatMessage } from '@/lib/chat-store';
import { handleCampaignReplyOrChatbot } from '@/lib/webhook/campaign-reply-handlers';
import {
  handleOutgoingFromMe,
  saveStatusBroadcastUpdate,
  upsertInboundContact,
} from '@/lib/webhook/contact-status-sync';
import {
  extractMessageText,
  extractMessagesArray,
  extractPushName,
  extractRecordBody,
  learnLidMapping,
  matchBrazilianPhone,
  normalizePhone,
  resolvePhoneFromJid,
  resolveWebhookInstanceName,
} from '@/lib/webhook/jid-phone';

/**
 * Registra resposta de aquecimento (WarmupLog) e agenda continuação rápida, ou delega
 * mensagens diretas para o fluxo de campanha / opt-out / gancho / chatbot.
 */
async function routeWarmupOrCampaignMessage(params: {
  instanceName: string;
  remoteJid: string;
  phone: string;
  pushName: string | null;
  messageText: string;
  incomingMessageId: string | undefined;
  isGroupMessage: boolean;
  isDirectMessage: boolean;
  isLidMessage: boolean;
  isReaction: boolean;
  isSticker: boolean;
  isAudio: boolean;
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
    isReaction,
    isSticker,
    isAudio,
  } = params;

  const instances = await prisma.whatsAppInstance.findMany({
    select: { phone: true },
  });
  const isLocalInstance = instances.some(
    (inst) => inst.phone && matchBrazilianPhone(phone, inst.phone)
  );

  const runningCampaigns = !isLocalInstance
    ? await prisma.warmupCampaign.findMany({
        where: {
          sourceInstance: instanceName,
          status: 'RUNNING',
        },
      })
    : [];

  const warmupCampaign =
    runningCampaigns.find((camp) => {
      const target = camp.targetPhone;
      const targetPhones = camp.targetPhones || '';
      if (isGroupMessage) {
        return target === remoteJid || targetPhones.includes(remoteJid);
      }
      return (
        matchBrazilianPhone(phone, target) ||
        targetPhones.split(',').some((p) => matchBrazilianPhone(phone, p))
      );
    }) || null;

  if (warmupCampaign && messageText) {
    console.log(
      `[Webhook] ✅ Resposta de aquecimento de ${phone} (grupo: ${isGroupMessage}) mapeada para campanha ${warmupCampaign.id} (${warmupCampaign.targetPhone})`
    );

    await prisma.warmupLog.create({
      data: {
        campaignId: warmupCampaign.id,
        fromInstance: isGroupMessage ? phone : warmupCampaign.targetPhone,
        toPhone: instanceName,
        message: messageText,
        messageType: isReaction
          ? 'REACTION'
          : isSticker
            ? 'STICKER'
            : isAudio
              ? 'AUDIO'
              : 'TEXT',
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
  } else if (
    !warmupCampaign &&
    !isLocalInstance &&
    messageText &&
    (isDirectMessage || isLidMessage)
  ) {
    await handleCampaignReplyOrChatbot({
      phone,
      pushName,
      messageText,
      instanceName,
    });
  }
}

/**
 * Processa eventos `MESSAGES_UPSERT` / `MESSAGE` recebidos da Evolution API.
 */
export async function handleMessagesUpsertEvent(
  payload: any,
  data: any
): Promise<void> {
  const messagesArray = extractMessagesArray(data);
  const instanceName = await resolveWebhookInstanceName(payload, data);

  console.log(
    `[Webhook Debug] MESSAGES_UPSERT - instance: ${instanceName}, mensagens: ${messagesArray.length}, payload:`,
    JSON.stringify(payload, null, 2)
  );

  for (const messageData of messagesArray) {
    const info = messageData?.Info || messageData?.info;
    const msg = messageData?.Message || messageData?.message;

    const isFromMe =
      messageData?.key?.fromMe === true ||
      messageData?.fromMe === true ||
      info?.IsFromMe === true ||
      info?.fromMe === true;
    const remoteJid =
      info?.Chat ||
      info?.Sender ||
      messageData?.key?.remoteJid ||
      messageData?.remoteJid ||
      messageData?.from ||
      '';
    const incomingMessageId =
      info?.ID || info?.id || messageData?.key?.id || messageData?.id;

    const isGroupMessage = remoteJid.endsWith('@g.us');
    const isDirectMessage =
      remoteJid.endsWith('@s.whatsapp.net') ||
      (!remoteJid.includes('@') && remoteJid.length >= 8);
    const isLidMessage = remoteJid.endsWith('@lid');
    const isStatusUpdate = remoteJid === 'status@broadcast';

    console.log(
      `[Webhook Details] isFromMe:${isFromMe}, remoteJid:${remoteJid}, isDirect:${isDirectMessage}, isLid:${isLidMessage}, isGroup:${isGroupMessage}, instanceName:${instanceName}`
    );

    if (
      instanceName &&
      remoteJid &&
      !isStatusUpdate &&
      (isDirectMessage || isLidMessage || isGroupMessage)
    ) {
      const recordTimestamp = Number(
        messageData?.messageTimestamp || info?.Timestamp || 0
      );
      void recordChatMessage({
        instanceName,
        remoteJid,
        phone: remoteJid.endsWith('@s.whatsapp.net')
          ? normalizePhone(remoteJid.split('@')[0])
          : null,
        pushName:
          info?.PushName || info?.pushName || messageData?.pushName || null,
        fromMe: isFromMe,
        body: extractRecordBody(msg, messageData),
        messageId: incomingMessageId || null,
        timestamp: recordTimestamp > 0 ? recordTimestamp : undefined,
      });

      learnLidMapping(
        remoteJid,
        messageData?.key?.remoteJidAlt || messageData?.key?.participantAlt
      );
    }

    if (
      !isFromMe &&
      remoteJid &&
      (isDirectMessage || isLidMessage || isGroupMessage || isStatusUpdate) &&
      instanceName
    ) {
      if (incomingMessageId) {
        try {
          const isFirst = await redisConnection.set(
            `wajato:msg_dedup:${incomingMessageId}`,
            '1',
            'EX',
            60,
            'NX'
          );
          if (!isFirst) {
            console.log(
              `[Webhook] Mensagem duplicada ignorada (ID: ${incomingMessageId})`
            );
            continue;
          }
        } catch {}
      }

      const altJid =
        info?.SenderAlt ||
        messageData?.key?.remoteJidAlt ||
        messageData?.key?.participantAlt;
      const senderJid =
        isGroupMessage || isStatusUpdate
          ? info?.Sender || messageData?.key?.participant || remoteJid
          : altJid && altJid.includes('@s.whatsapp.net')
            ? altJid
            : info?.Sender || remoteJid;

      const phone = resolvePhoneFromJid(senderJid);

      if (isLidMessage && altJid) {
        lidResolver.addMapping(remoteJid, altJid);
      }

      try {
        await prisma.whatsAppInstance.updateMany({
          where: { name: instanceName },
          data: { unrepliedMsgCount: 0 },
        });
      } catch (err: any) {
        console.error(
          `[Webhook] Erro ao resetar unrepliedMsgCount para ${instanceName}:`,
          err.message
        );
      }

      const messageText = extractMessageText(msg, messageData);
      const pushName = extractPushName(info, messageData, data, payload);

      console.log(
        `[Webhook Debug] Mensagem de ${phone} (isFromMe:${isFromMe}, grupo:${isGroupMessage}, status:${isStatusUpdate}): "${messageText}" pushName:"${pushName}"`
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
        continue;
      }

      if ((isDirectMessage || isLidMessage) && phone) {
        await upsertInboundContact({ phone, pushName, instanceName });
      }

      if (messageText || isGroupMessage) {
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
          isReaction: !!msg?.reactionMessage,
          isSticker: !!msg?.stickerMessage,
          isAudio: !!msg?.audioMessage,
        });
      }
    } else if (
      isFromMe &&
      remoteJid &&
      (isDirectMessage || isLidMessage) &&
      instanceName
    ) {
      await handleOutgoingFromMe({ messageData, remoteJid, incomingMessageId });
    }
  }
}
