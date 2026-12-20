import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { queueMessage } from '../lib/queue';
import { logger } from '../lib/logger';
import { recordMessageLogMainInstance } from '../lib/message-log-tracking';
import { advanceContactCrmStage } from '../lib/crm-pipeline';
import { queueTemplateDownloadCheck } from '../lib/template-followup-queue';
import {
  checkAndUpdateCampaignStatus,
  checkCampaignDegradation,
  computeBatchAwareNextDelayMs,
  isTransientSocketError,
  scheduleNextInCampaign,
} from './message-worker-status';

export interface FinalizeCampaignLogLike {
  contactId: string;
  campaign: {
    id: string;
    companyId?: string | null;
    delayMin?: number | null;
    delayMax?: number | null;
    batchSize?: number | null;
    batchCooldown?: number | null;
    followUpEnabled?: boolean | null;
    followUpTemplateId?: string | null;
    followUpDelayHours?: number | null;
    template?: { name?: string | null } | null;
  };
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function applyPostSendContactTags(
  log: FinalizeCampaignLogLike,
  activeInstanceName: string
): Promise<void> {
  try {
    const templateTag = log.campaign.template?.name
      ? `template:${log.campaign.template.name.trim()}`
      : null;
    const chipTag = activeInstanceName
      ? `chip:${activeInstanceName.trim()}`
      : null;
    const tagsToAdd = [templateTag, chipTag].filter((t): t is string =>
      Boolean(t)
    );

    const contactRow = await prisma.contact.findUnique({
      where: { id: log.contactId },
      select: { tags: true, companyId: true },
    });
    if (!contactRow) return;

    const currentTags = contactRow.tags || [];
    const mergedTags = Array.from(new Set([...currentTags, ...tagsToAdd]));
    const updateData: Prisma.ContactUpdateInput = {};
    if (mergedTags.length !== currentTags.length) {
      updateData.tags = mergedTags;
    }
    if (
      log.campaign.companyId &&
      contactRow.companyId !== log.campaign.companyId
    ) {
      updateData.company = { connect: { id: log.campaign.companyId } };
    }
    if (Object.keys(updateData).length > 0) {
      await prisma.contact.update({
        where: { id: log.contactId },
        data: updateData,
      });
    }
  } catch (tagErr: unknown) {
    logger.warn('[Worker] Aviso ao aplicar tags/empresa no contato:', {
      error: errMsg(tagErr),
    });
  }
}

async function scheduleFollowUpIfEnabled(params: {
  log: FinalizeCampaignLogLike;
  messageLogId: string;
  campaignId: string;
  contactId: string;
  phone: string;
}): Promise<void> {
  const { log, messageLogId, campaignId, contactId, phone } = params;
  if (!log.campaign.followUpEnabled || !log.campaign.followUpTemplateId) return;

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
  } catch (fErr: unknown) {
    logger.warn('[Worker] Erro ao agendar follow-up:', {
      error: errMsg(fErr),
    });
  }
}

export async function finalizeSuccessfulDelivery(params: {
  log: FinalizeCampaignLogLike;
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
  await recordMessageLogMainInstance(messageLogId, activeInstanceName);

  await applyPostSendContactTags(log, activeInstanceName);
  await advanceContactCrmStage({
    contactId,
    phone,
    targetRole: 'MESSAGE_SENT',
  });
  await scheduleFollowUpIfEnabled({
    log,
    messageLogId,
    campaignId,
    contactId,
    phone,
  });

  await queueTemplateDownloadCheck({
    phone,
    instanceName: activeInstanceName,
    templateSentAtMs: Date.now(),
    companyId: log.campaign.companyId ?? null,
    templateName: log.campaign.template?.name ?? null,
  });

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

  // Número sem WhatsApp: marca o contato como o pre-flight faz, sem contar como falha técnica
  if (
    /not registered on whatsapp|not on whatsapp|no lid found/i.test(
      lastErrorMsg
    )
  ) {
    const contact = await prisma.contact.findUnique({
      where: { id: contactId },
      select: { tags: true },
    });
    const tags = contact?.tags || [];
    await prisma.contact.update({
      where: { id: contactId },
      data: {
        tags: tags.includes('sem-whatsapp') ? tags : [...tags, 'sem-whatsapp'],
        optOut: true,
        optOutAt: new Date(),
      },
    });
    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: {
        status: 'FAILED',
        error: 'Número de telefone não possui conta ativa no WhatsApp',
      },
    });
    await checkAndUpdateCampaignStatus(campaignId);
    await scheduleNextInCampaign(campaignId, 2000);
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
