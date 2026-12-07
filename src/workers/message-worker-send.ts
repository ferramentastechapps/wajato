import { prisma } from '../lib/prisma';
import { evolutionApi, extractSentMessageId } from '../lib/evolution';
import { queueMessage } from '../lib/queue';
import {
  getNextWhatsAppInstance,
  reportChipFailure,
  reportChipSuccess,
} from '../lib/chip-router';
import { logger } from '../lib/logger';
import {
  checkAndUpdateCampaignStatus,
  checkCampaignDegradation,
  computeBatchAwareNextDelayMs,
  isTransientSocketError,
  scheduleNextInCampaign,
} from './message-worker-status';

async function sendMediaOrTextOnChip(params: {
  instanceName: string;
  phone: string;
  imageUrl: string | null | undefined;
  messageText: string;
  isFallback: boolean;
}): Promise<string | null> {
  const { instanceName, phone, imageUrl, messageText, isFallback } = params;
  if (!imageUrl) {
    const textResp = await evolutionApi.sendTextMessage(
      instanceName,
      phone,
      messageText
    );
    return extractSentMessageId(textResp);
  }

  try {
    const mediaResp = await evolutionApi.sendMediaMessage(
      instanceName,
      phone,
      imageUrl,
      'image',
      messageText
    );
    return extractSentMessageId(mediaResp);
  } catch (mediaErr: any) {
    const isTransient = isTransientSocketError(mediaErr?.message);
    if (!isFallback) {
      logger.warn(`[Worker] Falha ao enviar mídia (${mediaErr?.message}).`, {
        phone,
        instance: instanceName,
        imageUrl,
        isTransient,
      });
    }
    if (isTransient) throw mediaErr;

    if (isFallback) {
      logger.warn(
        `[Worker Fallback] Falha na mídia no chip reserva (${mediaErr?.message}). Enviando texto simples.`
      );
    }
    const textResp = await evolutionApi.sendTextMessage(
      instanceName,
      phone,
      messageText
    );
    return extractSentMessageId(textResp);
  }
}

export async function dispatchMainMessageWithFallback(params: {
  initialInstanceName: string;
  phone: string;
  imageUrl: string | null | undefined;
  messageText: string;
  messageLogId: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<{
  sentSuccess: boolean;
  activeInstanceName: string;
  sentMessageId: string | null;
  lastErrorMsg: string;
}> {
  const {
    phone,
    imageUrl,
    messageText,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;
  let activeInstanceName = params.initialInstanceName;
  let sentMessageId: string | null = null;
  let lastErrorMsg = '';

  try {
    sentMessageId = await sendMediaOrTextOnChip({
      instanceName: activeInstanceName,
      phone,
      imageUrl,
      messageText,
      isFallback: false,
    });
    logger.info('Mensagem enviada com sucesso', {
      messageLogId,
      phone,
      instance: activeInstanceName,
      messageId: sentMessageId,
    });
    await reportChipSuccess(activeInstanceName);
    return {
      sentSuccess: true,
      activeInstanceName,
      sentMessageId,
      lastErrorMsg,
    };
  } catch (primaryError: any) {
    lastErrorMsg = primaryError?.message || 'Falha no envio primário';
    const isPrimaryTransient = isTransientSocketError(lastErrorMsg);

    logger.warn(
      'Falha no envio com chip primário, tentando chip alternativo...',
      {
        instance: activeInstanceName,
        error: lastErrorMsg,
        isTransient: isPrimaryTransient,
        messageLogId,
      }
    );
    await reportChipFailure(activeInstanceName, lastErrorMsg);

    if (isPrimaryTransient) await new Promise((r) => setTimeout(r, 2000));

    const fallbackInstance = await getNextWhatsAppInstance(
      [activeInstanceName],
      campaignAllowedInstances,
      isOnlyMature
    );
    if (fallbackInstance && fallbackInstance !== activeInstanceName) {
      try {
        sentMessageId = await sendMediaOrTextOnChip({
          instanceName: fallbackInstance,
          phone,
          imageUrl,
          messageText,
          isFallback: true,
        });
        activeInstanceName = fallbackInstance;
        logger.info('Mensagem enviada com sucesso via chip fallback!', {
          messageLogId,
          phone,
          instance: fallbackInstance,
          messageId: sentMessageId,
        });
        await reportChipSuccess(fallbackInstance);
        return {
          sentSuccess: true,
          activeInstanceName,
          sentMessageId,
          lastErrorMsg,
        };
      } catch (fallbackError: any) {
        lastErrorMsg = fallbackError?.message || lastErrorMsg;
        await reportChipFailure(fallbackInstance, lastErrorMsg);
      }
    }
  }

  return {
    sentSuccess: false,
    activeInstanceName,
    sentMessageId,
    lastErrorMsg,
  };
}

export async function finalizeSuccessfulDelivery(params: {
  log: any;
  messageLogId: string;
  campaignId: string;
  contactId: string;
  phone: string;
  activeInstanceName: string;
  sentMessageId: string | null;
  chosenVariantIndex: number;
  chosenVariant: string;
}): Promise<void> {
  const {
    log,
    messageLogId,
    campaignId,
    contactId,
    phone,
    activeInstanceName,
    sentMessageId,
    chosenVariantIndex,
    chosenVariant,
  } = params;

  await prisma.messageLog.update({
    where: { id: messageLogId },
    data: {
      status: 'SENT',
      messageId: sentMessageId,
      sentAt: new Date(),
      variantIndex: chosenVariantIndex,
      variantText: chosenVariant,
      error: null,
    },
  });

  try {
    const templateTag = log.campaign.template?.name
      ? `template:${log.campaign.template.name.trim()}`
      : null;
    const chipTag = activeInstanceName
      ? `chip:${activeInstanceName.trim()}`
      : null;
    const tagsToAdd = [templateTag, chipTag].filter(Boolean) as string[];

    const contactRow = await prisma.contact.findUnique({
      where: { id: log.contactId },
      select: { tags: true, companyId: true },
    });

    if (contactRow) {
      const currentTags = contactRow.tags || [];
      const mergedTags = Array.from(new Set([...currentTags, ...tagsToAdd]));
      const updateData: any = {};
      if (mergedTags.length !== currentTags.length)
        updateData.tags = mergedTags;
      if (
        log.campaign.companyId &&
        contactRow.companyId !== log.campaign.companyId
      ) {
        updateData.companyId = log.campaign.companyId;
      }
      if (Object.keys(updateData).length > 0) {
        await prisma.contact.update({
          where: { id: log.contactId },
          data: updateData,
        });
      }
    }
  } catch (tagErr: any) {
    logger.warn?.(
      '[Worker] Aviso ao aplicar tags/empresa no contato:',
      tagErr?.message
    );
  }

  if (log.campaign.followUpEnabled && log.campaign.followUpTemplateId) {
    try {
      const { queueFollowUpMessage } = await import('@/lib/queue');
      const delayHours = log.campaign.followUpDelayHours || 24;
      const delayMs = delayHours * 3600 * 1000;
      await queueFollowUpMessage(
        { messageLogId, campaignId, contactId, phone },
        delayMs
      );
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: {
          followUpStatus: 'SCHEDULED',
          followUpScheduledFor: new Date(Date.now() + delayMs),
        },
      });
      logger.info(
        `[Worker] ⏰ Follow-up agendado para daqui a ${delayHours}h caso não responda.`,
        { phone }
      );
    } catch (fErr: any) {
      logger.warn?.('[Worker] Erro ao agendar follow-up:', fErr?.message);
    }
  }

  await checkAndUpdateCampaignStatus(campaignId);
  const nextDelayMs = await computeBatchAwareNextDelayMs(log.campaign);
  await scheduleNextInCampaign(campaignId, nextDelayMs);
}

export async function handleFailedMessageDelivery(params: {
  messageLogId: string;
  campaignId: string;
  contactId: string;
  phone: string;
  activeInstanceName: string;
  lastErrorMsg: string;
}): Promise<void> {
  const {
    messageLogId,
    campaignId,
    contactId,
    phone,
    activeInstanceName,
    lastErrorMsg,
  } = params;
  logger.error('Erro ao enviar mensagem após todas as tentativas', {
    messageLogId,
    error: lastErrorMsg,
    instance: activeInstanceName,
  });

  if (isTransientSocketError(lastErrorMsg)) {
    logger.warn(
      `[Worker] Oscilação transitória de conexão em todos os chips (${lastErrorMsg}). Aguardando 15s para reconexão automática do Baileys e retentando contato...`,
      { messageLogId, phone }
    );

    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: {
        status: 'PENDING',
        error: `Oscilação temporária de conexão (${lastErrorMsg}) - retentando`,
      },
    });

    await queueMessage({ messageLogId, campaignId, contactId, phone }, 15000);
    return;
  }

  await prisma.messageLog.update({
    where: { id: messageLogId },
    data: { status: 'FAILED', error: lastErrorMsg },
  });

  await checkCampaignDegradation(campaignId);
  await checkAndUpdateCampaignStatus(campaignId);
  await scheduleNextInCampaign(campaignId, 5000);

  throw new Error(lastErrorMsg);
}
