import { Worker, Job } from 'bullmq';
import { redisConfiguration } from '../lib/redis';
import { prisma } from '../lib/prisma';
import { MessageJobData, queueMessage } from '../lib/queue';
import { getNextWhatsAppInstance } from '../lib/chip-router';
import { getChipCategoryDailyCount } from '../lib/warmup-rate-limiter';
import { logger } from '../lib/logger';
import { formatMessageText } from '../lib/spintax';
import { processFollowUpJob } from './message-worker-followup';
import {
  handlePreflightWhatsAppCheck,
  processAntiBanHookStep,
} from './message-worker-hook';
import {
  dispatchMainMessageWithFallback,
  finalizeSuccessfulDelivery,
  handleFailedMessageDelivery,
} from './message-worker-send';
import {
  isTransientSocketError,
  rescheduleIfOutsideWindow,
} from './message-worker-status';
import {
  type LoadedCampaignLog,
  loadCampaignLog,
  validateLogEligibility,
} from './message-worker-eligibility';
import './warmup-worker';
import './warmup-pool-worker';
import './scheduler-worker';
import './trial-feedback-worker';
import './template-followup-worker';

export { isTransientSocketError };

logger.info('Iniciando o Worker de Mensagens do WaJato...');

async function runPreSendGates(
  log: LoadedCampaignLog,
  jobData: MessageJobData,
  campaignAllowedInstances: string[] | null,
  isOnlyMature: boolean
): Promise<boolean> {
  const { messageLogId, campaignId, contactId, phone } = jobData;
  if (
    await rescheduleIfOutsideWindow({
      campaign: log.campaign,
      campaignId,
      messageLogId,
      contactId,
      phone,
    })
  ) {
    return true;
  }

  if (
    await handlePreflightWhatsAppCheck({
      phone,
      contactId,
      campaignId,
      messageLogId,
      existingTags: log.contact.tags,
      campaignAllowedInstances,
      isOnlyMature,
    })
  ) {
    return true;
  }

  const contactName = log.contact.name || 'Cliente';
  const groupLink = log.campaign.group?.description || '';
  return processAntiBanHookStep({
    log,
    phone,
    contactId,
    contactName,
    groupLink,
    campaignId,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  });
}

async function processCampaignSendJob(jobData: MessageJobData): Promise<void> {
  const { messageLogId, campaignId, contactId, phone } = jobData;
  if (jobData.isFollowUp) {
    await processFollowUpJob(jobData);
    return;
  }

  logger.info('Processando mensagem no worker', {
    messageLogId,
    campaignId,
    contactId,
    phone,
  });

  const log = await loadCampaignLog(messageLogId);
  if (!log) {
    logger.error('Log de mensagem não encontrado no banco', { messageLogId });
    return;
  }
  if (!(await validateLogEligibility(log, jobData))) return;

  const campaignAllowedInstances =
    log.campaign.instanceMode === 'SPECIFIC' &&
    log.campaign.instanceNames?.length > 0
      ? log.campaign.instanceNames
      : null;
  const isOnlyMature = log.campaign.instanceMode !== 'SPECIFIC';

  if (
    await runPreSendGates(log, jobData, campaignAllowedInstances, isOnlyMature)
  ) {
    return;
  }

  await dispatchAndFinalizeTemplateMessage({
    log,
    messageLogId,
    campaignId,
    contactId,
    phone,
    contactName: log.contact.name || 'Cliente',
    groupLink: log.campaign.group?.description || '',
    campaignAllowedInstances,
    isOnlyMature,
  });
}

async function dispatchAndFinalizeTemplateMessage(params: {
  log: LoadedCampaignLog;
  messageLogId: string;
  campaignId: string;
  contactId: string;
  phone: string;
  contactName: string;
  groupLink: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<void> {
  const {
    log,
    messageLogId,
    campaignId,
    contactId,
    phone,
    contactName,
    groupLink,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;

  const template = log.campaign.template;

  // Build all variants with their images
  const bodyVariantsMedia = Array.isArray(template.bodyVariantsMedia)
    ? (template.bodyVariantsMedia as Array<{
        text: string;
        imageUrl: string | null;
      }>)
    : [];

  const allVariantsWithImages = [
    { text: template.body, imageUrl: template.imageUrl },
    ...bodyVariantsMedia,
    ...(log.campaign.messageVariants || []).map((text) => ({
      text,
      imageUrl: null,
    })),
  ];

  const chosenVariantIndex = Math.floor(
    Math.random() * allVariantsWithImages.length
  );
  const chosenVariantData = allVariantsWithImages[chosenVariantIndex];
  const messageText = formatMessageText(chosenVariantData.text, {
    name: contactName,
    link: groupLink,
  });

  const initialInstanceName = await getNextWhatsAppInstance(
    [],
    campaignAllowedInstances,
    isOnlyMature
  );

  const chipData = await prisma.whatsAppInstance.findUnique({
    where: { name: initialInstanceName },
    select: {
      dailyMsgCount: true,
      dailyLimitToday: true,
      maxDailyLimit: true,
      campaignDailyMsgCount: true,
      campaignDailyLimit: true,
    },
  });
  if (chipData) {
    const redisCampaignCount = await getChipCategoryDailyCount(
      initialInstanceName,
      'CAMPAIGN'
    ).catch(() => 0);
    const effectiveCampaignCount = Math.max(
      chipData.campaignDailyMsgCount ?? 0,
      redisCampaignCount
    );
    const campaignCap =
      chipData.campaignDailyLimit ??
      chipData.dailyLimitToday ??
      chipData.maxDailyLimit ??
      200;
    const totalCap = chipData.dailyLimitToday || chipData.maxDailyLimit || 200;
    if (
      effectiveCampaignCount >= campaignCap ||
      chipData.dailyMsgCount >= totalCap
    ) {
      logger.warn(
        `[Worker] Chip ${initialInstanceName} atingiu limite diário de disparo (${effectiveCampaignCount}/${campaignCap}, total ${chipData.dailyMsgCount}/${totalCap}). Reagendando mensagem em 60s.`,
        { messageLogId, phone }
      );
      await queueMessage(
        { messageLogId, campaignId, contactId, phone },
        60_000
      );
      return;
    }
  }

  const delivery = await dispatchMainMessageWithFallback({
    initialInstanceName,
    phone,
    imageUrl: chosenVariantData.imageUrl,
    messageText,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  });

  if (delivery.sentSuccess) {
    await finalizeSuccessfulDelivery({
      log,
      messageLogId,
      campaignId,
      contactId,
      phone,
      activeInstanceName: delivery.activeInstanceName,
      sentMessageId: delivery.sentMessageId,
      chosenVariantIndex,
      chosenVariant: chosenVariantData.text,
    });
  } else {
    await handleFailedMessageDelivery({
      messageLogId,
      campaignId,
      contactId,
      phone,
      activeInstanceName: delivery.activeInstanceName,
      lastErrorMsg: delivery.lastErrorMsg,
    });
  }
}

const worker = new Worker(
  'message-queue',
  async (job: Job<MessageJobData>) => {
    try {
      await processCampaignSendJob(job.data);
    } catch (err: unknown) {
      if (!(err instanceof Error) || err.name !== 'NoChipAvailableError')
        throw err;
      // Chips bloqueados por falta de resposta: espera em vez de marcar FAILED
      logger.warn(
        '[Worker] Nenhum chip livre (limite sem resposta). Reagendando em 15 min.',
        {
          messageLogId: job.data.messageLogId,
        }
      );
      await queueMessage(job.data, 15 * 60_000);
    }
  },
  {
    connection: redisConfiguration,
    concurrency: 1,
  }
);

worker.on('failed', (job, err) => {
  logger.error('Job de disparo de mensagem falhou', {
    jobId: job?.id,
    error: err.message,
  });
});

worker.on('error', (err) => {
  logger.error('Erro fatal no Message Worker', err);
});
