import { prisma } from '../lib/prisma';
import { messageQueue, queueMessage } from '../lib/queue';
import {
  type SegmentFilters,
  resolveContactsForSegment,
} from '../lib/segment-resolver';
import {
  type HookTemplateFlags,
  buildDispatchablePendingWhere,
} from '../lib/campaign-hook-query';
import { findBlockedContactIds } from '../lib/campaign-contact-block';
import { logger } from '../lib/logger';

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function resolveScheduledContacts(campaign: {
  segmentId: string | null;
  segment: { filters: unknown } | null;
  group: { contacts: Array<{ id: string; phone: string }> } | null;
}): Promise<Array<{ id: string; phone: string }>> {
  if (campaign.segmentId && campaign.segment) {
    const rawFilters = campaign.segment.filters;
    const filters = (
      typeof rawFilters === 'string' ? JSON.parse(rawFilters) : rawFilters
    ) as SegmentFilters;
    return resolveContactsForSegment(filters);
  }
  return campaign.group ? campaign.group.contacts : [];
}

async function enqueueScheduledCampaign(campaign: {
  id: string;
  name: string;
  segmentId: string | null;
  segment: { filters: unknown } | null;
  group: { contacts: Array<{ id: string; phone: string }> } | null;
}): Promise<void> {
  try {
    const contacts = await resolveScheduledContacts(campaign);

    if (contacts.length === 0) {
      logger.warn('Campanha sem contatos. Ignorando.', {
        campaignId: campaign.id,
      });
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: { status: 'COMPLETED' },
      });
      return;
    }

    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { status: 'SENDING' },
    });

    const blockedIds = await findBlockedContactIds(
      contacts.map((c) => c.id),
      campaign.id
    );

    for (const contact of contacts) {
      await prisma.messageLog.create({
        data: blockedIds.has(contact.id)
          ? {
              campaignId: campaign.id,
              contactId: contact.id,
              status: 'FAILED',
              error: 'Número bloqueado: opt-out ou falha de envio anterior',
            }
          : {
              campaignId: campaign.id,
              contactId: contact.id,
              status: 'PENDING',
            },
      });
    }

    const firstPending = await prisma.messageLog.findFirst({
      where: buildDispatchablePendingWhere(campaign.id, null),
      orderBy: { updatedAt: 'asc' },
      include: { contact: true },
    });

    if (firstPending) {
      await queueMessage(
        {
          messageLogId: firstPending.id,
          campaignId: campaign.id,
          contactId: firstPending.contactId,
          phone: firstPending.contact.phone,
        },
        0
      );
    } else {
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: { status: 'COMPLETED' },
      });
    }

    logger.info('Campanha agendada despachada para a esteira dinâmica', {
      campaignId: campaign.id,
      campaignName: campaign.name,
      contactsCount: contacts.length,
    });
  } catch (err: unknown) {
    logger.error('Erro ao despachar campanha agendada', {
      campaignId: campaign.id,
      error: errMsg(err),
    });
  }
}

export async function dispatchScheduledCampaigns(): Promise<void> {
  try {
    const now = new Date();
    const campaigns = await prisma.campaign.findMany({
      where: {
        status: 'DRAFT',
        scheduledAt: { lte: now, not: null },
      },
      include: {
        group: { include: { contacts: { select: { id: true, phone: true } } } },
        segment: true,
        template: { select: { id: true, name: true } },
      },
    });

    if (campaigns.length === 0) return;
    logger.info('Campanhas agendadas encontradas para despachar', {
      count: campaigns.length,
    });

    for (const campaign of campaigns) {
      await enqueueScheduledCampaign(campaign);
    }
  } catch (err: unknown) {
    logger.error('Erro crítico no loop de agendamento do Scheduler', {
      error: errMsg(err),
    });
  }
}

async function healSingleRunningCampaign(camp: {
  id: string;
  name: string;
  allowedDays: number[];
  startHour: number | null;
  endHour: number | null;
  template: HookTemplateFlags | null;
}): Promise<void> {
  const nowBRT = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })
  );
  const currentHour = nowBRT.getHours();
  const isDayAllowed = (camp.allowedDays || [1, 2, 3, 4, 5, 6]).includes(
    nowBRT.getDay()
  );
  const isHourAllowed =
    currentHour >= (camp.startHour ?? 8) && currentHour < (camp.endHour ?? 20);

  if (!isDayAllowed || !isHourAllowed) return;

  const nextPending = await prisma.messageLog.findFirst({
    where: buildDispatchablePendingWhere(camp.id, camp.template),
    orderBy: { updatedAt: 'asc' },
    include: { contact: true },
  });

  if (!nextPending) {
    const totalPending = await prisma.messageLog.count({
      where: { campaignId: camp.id, status: 'PENDING' },
    });
    if (totalPending === 0) {
      await prisma.campaign.update({
        where: { id: camp.id },
        data: { status: 'COMPLETED' },
      });
    }
    return;
  }

  const jobs = await messageQueue.getJobs(
    ['active', 'delayed', 'waiting'],
    0,
    500
  );
  const hasJob = jobs.some((j) => j.data?.campaignId === camp.id);
  if (!hasJob) {
    logger.info(
      `[Auto-Healer] Campanha ${camp.name} estava ativa com contatos pendentes mas sem job na fila. Reativando envio do contato ${nextPending.id}...`
    );
    await queueMessage(
      {
        messageLogId: nextPending.id,
        campaignId: camp.id,
        contactId: nextPending.contactId,
        phone: nextPending.contact.phone,
      },
      0
    );
  }
}

export async function runCampaignAutoHealer(): Promise<void> {
  try {
    const runningCampaigns = await prisma.campaign.findMany({
      where: { status: 'SENDING' },
      include: {
        template: { select: { enableHook: true, hookMode: true } },
      },
    });

    for (const camp of runningCampaigns) {
      await healSingleRunningCampaign(camp);
    }
  } catch (healerErr: unknown) {
    logger.error('[Auto-Healer] Erro no verificador de campanhas:', {
      error: errMsg(healerErr),
    });
  }
}
