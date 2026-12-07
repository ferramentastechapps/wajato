import { prisma } from '../lib/prisma';
import { evolutionApi } from '../lib/evolution';
import { MessageJobData } from '../lib/queue';
import { getNextWhatsAppInstance, reportChipSuccess } from '../lib/chip-router';
import { logger } from '../lib/logger';
import { formatMessageText } from '../lib/spintax';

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
      campaign: {
        include: {
          followUpTemplate: true,
        },
      },
    },
  });

  if (!followLog || !followLog.campaign?.followUpTemplate) {
    logger.info('[FollowUp] Log ou template de follow-up não encontrado.');
    return;
  }

  if (followLog.followUpStatus !== 'SCHEDULED') {
    logger.info(
      `[FollowUp] Status "${followLog.followUpStatus}" não é SCHEDULED. Abortando.`,
      { messageLogId }
    );
    return;
  }

  if (followLog.contact.optOut) {
    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: { followUpStatus: 'CANCELLED' },
    });
    logger.info('[FollowUp] Contato em opt-out, cancelando follow-up.');
    return;
  }

  if (followLog.sentAt) {
    const replyCheck = await prisma.chatMessage.findFirst({
      where: {
        phone,
        fromMe: false,
        timestamp: { gte: Math.floor(followLog.sentAt.getTime() / 1000) },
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
      return;
    }
  }

  const followTemplate = followLog.campaign.followUpTemplate;
  const mainText = formatMessageText(followTemplate.body, {
    name: followLog.contact.name || 'Cliente',
  });
  const campaignAllowedInstances =
    followLog.campaign.instanceMode === 'SPECIFIC' &&
    followLog.campaign.instanceNames?.length > 0
      ? followLog.campaign.instanceNames
      : null;
  const isOnlyMature = followLog.campaign.instanceMode !== 'SPECIFIC';

  let instanceName = await getNextWhatsAppInstance(
    [],
    campaignAllowedInstances,
    isOnlyMature
  );
  let sentSuccess = false;

  try {
    await sendFollowUpOnChip(
      instanceName,
      phone,
      followTemplate.imageUrl,
      mainText
    );
    sentSuccess = true;
    await reportChipSuccess(instanceName);
  } catch (err: any) {
    logger.warn(
      '[FollowUp] Falha ao enviar follow-up com chip primário, tentando fallback...',
      { error: err?.message }
    );
    const fallback = await getNextWhatsAppInstance(
      [instanceName],
      campaignAllowedInstances,
      isOnlyMature
    );
    if (fallback && fallback !== instanceName) {
      try {
        await sendFollowUpOnChip(
          fallback,
          phone,
          followTemplate.imageUrl,
          mainText
        );
        sentSuccess = true;
        instanceName = fallback;
        await reportChipSuccess(fallback);
      } catch (fbErr: any) {
        logger.error(
          '[FollowUp] Falha total ao enviar follow-up:',
          fbErr?.message
        );
      }
    }
  }

  if (sentSuccess) {
    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: {
        followUpStatus: 'SENT',
        followUpSentAt: new Date(),
      },
    });

    try {
      const followTag = `template:${followTemplate.name.trim()}`;
      const chipTag = instanceName ? `chip:${instanceName.trim()}` : null;
      const curTags = followLog.contact.tags || [];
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
          where: { id: followLog.contactId },
          data: { tags: merged },
        });
      }
    } catch {}
    logger.info(
      '[FollowUp] ✅ 2º Template enviado com sucesso após 24h sem resposta!',
      {
        phone,
        template: followTemplate.name,
      }
    );
  }
}
