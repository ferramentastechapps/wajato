import { prisma } from '../lib/prisma';
import { evolutionApi } from '../lib/evolution';
import { MessageJobData } from '../lib/queue';
import { getNextWhatsAppInstance, reportChipSuccess } from '../lib/chip-router';
import { logger } from '../lib/logger';
import { markContactSendFailureTag } from '../lib/campaign-contact-block';
import { formatMessageText } from '../lib/spintax';
import { advanceContactCrmStage } from '../lib/crm-pipeline';

function errMsg(err: unknown): string | undefined {
  return err instanceof Error ? err.message : undefined;
}

async function sendFollowUpOnChip(
  instanceName: string,
  phone: string,
  imageUrl: string | null | undefined,
  text: string
): Promise<void> {
  if (imageUrl) {
    await evolutionApi.sendMediaMessage(
      instanceName,
      phone,
      imageUrl,
      'image',
      text
    );
  } else {
    await evolutionApi.sendTextMessage(instanceName, phone, text);
  }
}

async function trySendFollowUpWithFallback(params: {
  phone: string;
  imageUrl: string | null | undefined;
  mainText: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<{ sentSuccess: boolean; instanceName: string }> {
  const { phone, imageUrl, mainText, campaignAllowedInstances, isOnlyMature } =
    params;

  let instanceName = await getNextWhatsAppInstance(
    [],
    campaignAllowedInstances,
    isOnlyMature
  );

  try {
    await sendFollowUpOnChip(instanceName, phone, imageUrl, mainText);
    await reportChipSuccess(instanceName, 'CAMPAIGN');
    return { sentSuccess: true, instanceName };
  } catch (err: unknown) {
    logger.warn(
      '[FollowUp] Falha ao enviar follow-up com chip primário, tentando fallback...',
      { error: errMsg(err) }
    );
    const fallback = await getNextWhatsAppInstance(
      [instanceName],
      campaignAllowedInstances,
      isOnlyMature
    );
    if (fallback && fallback !== instanceName) {
      try {
        await sendFollowUpOnChip(fallback, phone, imageUrl, mainText);
        instanceName = fallback;
        await reportChipSuccess(fallback, 'CAMPAIGN');
        return { sentSuccess: true, instanceName };
      } catch (fbErr: unknown) {
        logger.error('[FollowUp] Falha total ao enviar follow-up:', {
          error: errMsg(fbErr),
        });
      }
    }
    return { sentSuccess: false, instanceName };
  }
}

async function recordFollowUpSuccess(params: {
  messageLogId: string;
  contactId: string;
  currentTags: string[] | null | undefined;
  templateName: string;
  instanceName: string;
  phone: string;
}): Promise<void> {
  const {
    messageLogId,
    contactId,
    currentTags,
    templateName,
    instanceName,
    phone,
  } = params;

  await prisma.messageLog.update({
    where: { id: messageLogId },
    data: { followUpStatus: 'SENT', followUpSentAt: new Date() },
  });
  await advanceContactCrmStage({
    contactId,
    phone,
    targetRole: 'MESSAGE_SENT',
  });

  try {
    const followTag = `template:${templateName.trim()}`;
    const chipTag = instanceName ? `chip:${instanceName.trim()}` : null;
    const curTags = currentTags || [];
    const merged = Array.from(
      new Set([
        ...curTags,
        followTag,
        'follow-up',
        ...(chipTag ? [chipTag] : []),
      ])
    );
    if (merged.length !== curTags.length) {
      await prisma.contact.update({
        where: { id: contactId },
        data: { tags: merged },
      });
    }
  } catch {
    // Ignora falha ao atualizar tags secundárias
  }

  logger.info(
    '[FollowUp] ✅ 2º Template enviado com sucesso após 24h sem resposta!',
    { phone, template: templateName }
  );
}

async function checkFollowUpCancelled(params: {
  messageLogId: string;
  phone: string;
  followUpStatus: string | null;
  optOut: boolean;
  sentAt: Date | null;
}): Promise<boolean> {
  const { messageLogId, phone, followUpStatus, optOut, sentAt } = params;
  if (followUpStatus !== 'SCHEDULED') {
    logger.info(
      `[FollowUp] Status "${followUpStatus}" não é SCHEDULED. Abortando.`,
      { messageLogId }
    );
    return true;
  }

  if (optOut) {
    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: { followUpStatus: 'CANCELLED' },
    });
    logger.info('[FollowUp] Contato em opt-out, cancelando follow-up.');
    return true;
  }

  if (sentAt) {
    const replyCheck = await prisma.chatMessage.findFirst({
      where: {
        phone,
        fromMe: false,
        timestamp: { gte: Math.floor(sentAt.getTime() / 1000) },
      },
    });
    if (replyCheck) {
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: { followUpStatus: 'CANCELLED' },
      });
      logger.info(
        '[FollowUp] Contato respondeu antes das 24h, cancelando follow-up.',
        { phone }
      );
      return true;
    }
  }
  return false;
}

/**
 * Processa o disparo de follow-up automático (2º template após 24h sem resposta).
 */
export async function processFollowUpJob(
  jobData: MessageJobData
): Promise<void> {
  const { messageLogId, phone } = jobData;
  logger.info('Processando disparo de follow-up (2º template)', {
    messageLogId,
    phone,
  });

  const followLog = await prisma.messageLog.findUnique({
    where: { id: messageLogId },
    include: {
      contact: true,
      campaign: { include: { followUpTemplate: true } },
    },
  });

  if (!followLog || !followLog.campaign?.followUpTemplate) {
    logger.info('[FollowUp] Log ou template de follow-up não encontrado.');
    return;
  }

  const cancelled = await checkFollowUpCancelled({
    messageLogId,
    phone,
    followUpStatus: followLog.followUpStatus,
    optOut: followLog.contact.optOut,
    sentAt: followLog.sentAt,
  });
  if (cancelled) return;

  const followTemplate = followLog.campaign.followUpTemplate;
  const mainText = formatMessageText(followTemplate.body, {
    name: followLog.contact.name || 'Cliente',
  });
  const campaignAllowedInstances =
    followLog.campaign.instanceMode === 'SPECIFIC' &&
    followLog.campaign.instanceNames?.length > 0
      ? followLog.campaign.instanceNames
      : null;

  const { sentSuccess, instanceName } = await trySendFollowUpWithFallback({
    phone,
    imageUrl: followTemplate.imageUrl,
    mainText,
    campaignAllowedInstances,
    isOnlyMature: followLog.campaign.instanceMode !== 'SPECIFIC',
  });

  if (sentSuccess) {
    await recordFollowUpSuccess({
      messageLogId,
      contactId: followLog.contactId,
      currentTags: followLog.contact.tags,
      templateName: followTemplate.name,
      instanceName,
      phone,
    });
  } else {
    await markContactSendFailureTag(followLog.contactId);
    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: { followUpStatus: 'FAILED' },
    });
  }
}
