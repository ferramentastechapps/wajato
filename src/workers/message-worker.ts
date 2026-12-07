import { Worker, Job } from 'bullmq';
import { redisConfiguration } from '../lib/redis';
import { prisma } from '../lib/prisma';
import { MessageJobData, queueMessage } from '../lib/queue';
import { getNextWhatsAppInstance } from '../lib/chip-router';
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
  checkAndUpdateCampaignStatus,
  isTransientSocketError,
  randomBetween,
  rescheduleIfOutsideWindow,
  scheduleNextInCampaign,
} from './message-worker-status';
import './warmup-worker'; // Importa para iniciar o worker de aquecimento junto
import './warmup-pool-worker'; // Importa o worker de pool mútuo
import './scheduler-worker'; // Importa o worker de agendamento de campanhas

export { isTransientSocketError };

logger.info('Iniciando o Worker de Mensagens do WaJato...');

const worker = new Worker(
  'message-queue',
  async (job: Job<MessageJobData>) => {
    const { messageLogId, campaignId, contactId, phone } = job.data;

    if (job.data.isFollowUp) {
      await processFollowUpJob(job.data);
      return;
    }

    logger.info('Processando mensagem no worker', {
      messageLogId,
      campaignId,
      contactId,
      phone,
    });

    const log = await prisma.messageLog.findUnique({
      where: { id: messageLogId },
      include: {
        contact: true,
        campaign: {
          include: {
            template: true,
            group: true,
          },
        },
      },
    });

    if (!log) {
      logger.error('Log de mensagem não encontrado no banco', { messageLogId });
      return;
    }

    const templateTag = log.campaign.template?.name
      ? `template:${log.campaign.template.name.trim()}`
      : null;
    if (
      templateTag &&
      log.contact.tags &&
      log.contact.tags.includes(templateTag)
    ) {
      logger.warn(
        '[Anti-duplicata] Contato já recebeu este template. Pulando envio.',
        {
          phone: log.contact.phone,
          template: log.campaign.template?.name,
          existingTags: log.contact.tags,
        }
      );

      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: {
          status: 'FAILED',
          error: `Duplicata prevenida: contato já recebeu template "${log.campaign.template?.name}"`,
        },
      });

      const delay = randomBetween(
        log.campaign.delayMin * 1000,
        log.campaign.delayMax * 1000
      );
      await scheduleNextInCampaign(campaignId, delay);
      return;
    }

    if (log.contact.optOut) {
      logger.info('Contato em opt-out — envio bloqueado', {
        contactId,
        phone,
        messageLogId,
      });
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: {
          status: 'FAILED',
          error: 'Contato em opt-out (não deseja receber mensagens)',
        },
      });
      await checkAndUpdateCampaignStatus(campaignId);
      await scheduleNextInCampaign(campaignId, 1000);
      return;
    }

    const alreadySent = await prisma.messageLog.findFirst({
      where: {
        campaignId,
        contactId,
        id: { not: messageLogId },
        status: { in: ['SENT', 'DELIVERED', 'READ'] },
      },
    });
    if (alreadySent) {
      logger.info(
        'Contato já recebeu mensagem nesta campanha — ignorando duplicata',
        {
          contactId,
          phone,
          campaignId,
          messageLogId,
        }
      );
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: {
          status: 'FAILED',
          error: 'Mensagem já enviada anteriormente nesta campanha',
        },
      });
      await checkAndUpdateCampaignStatus(campaignId);
      await scheduleNextInCampaign(campaignId, 1000);
      return;
    }

    if (log.campaign.status !== 'SENDING') {
      logger.info('Campanha não está ativa, ignorando envio', {
        campaignId,
        status: log.campaign.status,
        messageLogId,
      });
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: { status: 'PENDING', error: 'Campanha não está ativa' },
      });
      return;
    }

    if (
      await rescheduleIfOutsideWindow({
        campaign: log.campaign,
        campaignId,
        messageLogId,
        contactId,
        phone,
      })
    ) {
      return;
    }

    const campaignAllowedInstances =
      log.campaign.instanceMode === 'SPECIFIC' &&
      log.campaign.instanceNames?.length > 0
        ? log.campaign.instanceNames
        : null;
    const isOnlyMature = log.campaign.instanceMode !== 'SPECIFIC';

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
      return;
    }

    const contactName = log.contact.name || 'Cliente';
    const groupLink = log.campaign.group?.description || '';

    if (
      await processAntiBanHookStep({
        log,
        phone,
        contactName,
        groupLink,
        campaignId,
        messageLogId,
        campaignAllowedInstances,
        isOnlyMature,
      })
    ) {
      return;
    }

    const template = log.campaign.template;
    const allVariants = [
      template.body,
      ...(template.bodyVariants || []),
      ...(log.campaign.messageVariants || []),
    ];
    const chosenVariantIndex = Math.floor(Math.random() * allVariants.length);
    const chosenVariant = allVariants[chosenVariantIndex];
    const messageText = formatMessageText(chosenVariant, {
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
      },
    });
    if (chipData) {
      const cap = chipData.dailyLimitToday || chipData.maxDailyLimit || 200;
      if (chipData.dailyMsgCount >= cap) {
        logger.warn(
          `[Worker] Chip ${initialInstanceName} atingiu limite diário (${chipData.dailyMsgCount}/${cap}). Reagendando mensagem em 60s.`,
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
      imageUrl: template.imageUrl,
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
        chosenVariant,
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
