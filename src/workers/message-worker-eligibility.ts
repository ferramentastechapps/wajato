import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import {
  NO_WHATSAPP_TAG,
  SEND_FAILURE_TAG,
  buildRealSendFailureWhere,
} from '../lib/campaign-contact-block';
import type { MessageJobData } from '../lib/queue';
import {
  checkAndUpdateCampaignStatus,
  scheduleNextInCampaign,
} from './message-worker-status';

export async function loadCampaignLog(messageLogId: string) {
  return prisma.messageLog.findUnique({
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
}

export type LoadedCampaignLog = NonNullable<
  Awaited<ReturnType<typeof loadCampaignLog>>
>;

async function rejectDuplicateOrOptedOutLog(
  log: LoadedCampaignLog,
  params: MessageJobData
): Promise<boolean> {
  const { messageLogId, campaignId, contactId, phone } = params;
  const templateTag = log.campaign.template?.name
    ? `template:${log.campaign.template.name.trim()}`
    : null;

  if (templateTag && log.contact.tags?.includes(templateTag)) {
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
    await checkAndUpdateCampaignStatus(campaignId);
    await scheduleNextInCampaign(campaignId, 1000);
    return true;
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
    return true;
  }

  if (
    log.contact.tags?.includes(SEND_FAILURE_TAG) ||
    log.contact.tags?.includes(NO_WHATSAPP_TAG)
  ) {
    logger.info('Contato bloqueado por falha de envio anterior — pulando', {
      contactId,
      phone,
      messageLogId,
    });
    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: {
        status: 'FAILED',
        error: 'Número bloqueado: falha de envio anterior',
      },
    });
    await checkAndUpdateCampaignStatus(campaignId);
    await scheduleNextInCampaign(campaignId, 1000);
    return true;
  }

  return false;
}

export async function validateLogEligibility(
  log: LoadedCampaignLog,
  params: MessageJobData
): Promise<boolean> {
  const { messageLogId, campaignId, contactId, phone } = params;
  if (['SENT', 'DELIVERED', 'READ', 'FAILED'].includes(log.status)) {
    logger.info(
      'Log de mensagem já finalizado anteriormente — ignorando job.',
      {
        messageLogId,
        status: log.status,
        phone,
      }
    );
    return false;
  }
  if (await rejectDuplicateOrOptedOutLog(log, params)) return false;

  const priorFailed = await prisma.messageLog.findFirst({
    where: buildRealSendFailureWhere({
      contactId,
      id: { not: messageLogId },
    }),
    select: { id: true },
  });
  if (priorFailed) {
    logger.info(
      'Número já possui falha de envio anterior — não tentando novamente',
      { contactId, phone, campaignId, messageLogId }
    );
    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: {
        status: 'FAILED',
        error: 'Número bloqueado: falha de envio anterior',
      },
    });
    await checkAndUpdateCampaignStatus(campaignId);
    await scheduleNextInCampaign(campaignId, 1000);
    return false;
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
      { contactId, phone, campaignId, messageLogId }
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
    return false;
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
    return false;
  }

  return true;
}
