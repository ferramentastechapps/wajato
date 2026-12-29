import type { CampaignStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { buildDispatchablePendingWhere } from '@/lib/campaign-hook-query';
import { findBlockedContactIds } from '@/lib/campaign-contact-block';
import {
  type SegmentFilters,
  resolveContactsForSegment,
} from '@/lib/segment-resolver';

export async function listCampaignsWithStats() {
  const campaigns = await prisma.campaign.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      group: { select: { id: true, name: true } },
      segment: { select: { id: true, name: true } },
      template: {
        select: {
          id: true,
          name: true,
          imageUrl: true,
          enableHook: true,
          hookMode: true,
        },
      },
      followUpTemplate: { select: { id: true, name: true, imageUrl: true } },
      company: { select: { id: true, name: true, segment: true } },
      _count: { select: { logs: true } },
    },
  });

  return Promise.all(
    campaigns.map(async (camp) => {
      const [stats, hookSentPending] = await Promise.all([
        prisma.messageLog.groupBy({
          by: ['status'],
          where: { campaignId: camp.id },
          _count: { id: true },
        }),
        prisma.messageLog.findMany({
          where: { campaignId: camp.id, status: 'PENDING', hookStatus: 'SENT' },
          select: { deliveredAt: true, readAt: true },
        }),
      ]);

      const statusCounts = {
        PENDING: 0,
        SENT: 0,
        DELIVERED: 0,
        READ: 0,
        FAILED: 0,
      };
      for (const s of stats) {
        statusCounts[s.status as keyof typeof statusCounts] = s._count.id;
      }
      statusCounts.PENDING = Math.max(
        0,
        statusCounts.PENDING - hookSentPending.length
      );
      for (const hookLog of hookSentPending) {
        if (hookLog.readAt) statusCounts.READ++;
        else if (hookLog.deliveredAt) statusCounts.DELIVERED++;
        else statusCounts.SENT++;
      }

      return {
        ...camp,
        stats: {
          total: camp._count.logs,
          sent: statusCounts.SENT + statusCounts.DELIVERED + statusCounts.READ,
          delivered: statusCounts.DELIVERED,
          read: statusCounts.READ,
          failed: statusCounts.FAILED,
          pending: statusCounts.PENDING,
          awaitingReply: hookSentPending.length,
        },
      };
    })
  );
}

export async function resolveDefaultCompanyId(
  companyId?: string | null
): Promise<string | null> {
  if (companyId) return companyId;
  const defaultComp = await prisma.company.findFirst({
    where: { isDefault: true },
  });
  return defaultComp?.id ?? null;
}

export interface CreateCampaignRecordInput {
  name: string;
  templateId: string;
  followUpEnabled?: boolean;
  followUpTemplateId?: string | null;
  followUpDelayHours?: number;
  groupId?: string | null;
  segmentId?: string | null;
  companyId?: string | null;
  delayMin: number;
  delayMax: number;
  messageVariants?: string[];
  batchSize?: number;
  batchCooldown?: number;
  startHour?: number;
  endHour?: number;
  allowedDays?: number[];
  saturdayStartHour?: number | null;
  saturdayEndHour?: number | null;
  sundayStartHour?: number | null;
  sundayEndHour?: number | null;
  instanceMode?: string;
  instanceNames?: string[];
  scheduledAt?: string | null;
}

function buildCampaignScheduleDefaults(data: CreateCampaignRecordInput) {
  return {
    delayMin: data.delayMin,
    delayMax: data.delayMax,
    messageVariants: data.messageVariants || [],
    batchSize: data.batchSize || 0,
    batchCooldown: data.batchCooldown || 600,
    startHour: data.startHour ?? 8,
    endHour: data.endHour ?? 20,
    allowedDays: data.allowedDays || [1, 2, 3, 4, 5, 6],
    saturdayStartHour: data.saturdayStartHour ?? null,
    saturdayEndHour: data.saturdayEndHour ?? null,
    sundayStartHour: data.sundayStartHour ?? null,
    sundayEndHour: data.sundayEndHour ?? null,
    instanceMode: data.instanceMode || 'AUTO_MATURE',
    instanceNames: data.instanceNames || [],
    scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
  };
}

function buildCampaignCreatePayload(
  data: CreateCampaignRecordInput,
  finalCompanyId: string | null
) {
  return {
    name: data.name,
    templateId: data.templateId,
    followUpEnabled: Boolean(data.followUpEnabled),
    followUpTemplateId:
      data.followUpEnabled && data.followUpTemplateId
        ? data.followUpTemplateId
        : null,
    followUpDelayHours: data.followUpDelayHours || 24,
    groupId: data.groupId || null,
    segmentId: data.segmentId || null,
    companyId: finalCompanyId,
    status: 'DRAFT' as const,
    ...buildCampaignScheduleDefaults(data),
  };
}

export async function createCampaignRecord(data: CreateCampaignRecordInput) {
  const finalCompanyId = await resolveDefaultCompanyId(data.companyId);
  return prisma.campaign.create({
    data: buildCampaignCreatePayload(data, finalCompanyId),
    include: {
      group: { select: { name: true } },
      segment: { select: { name: true } },
      template: { select: { name: true } },
      followUpTemplate: { select: { name: true } },
      company: { select: { name: true } },
    },
  });
}

export async function findCampaignDetails(id: string) {
  return prisma.campaign.findUnique({
    where: { id },
    include: {
      group: { select: { name: true, description: true } },
      segment: { select: { name: true } },
      template: {
        select: {
          name: true,
          imageUrl: true,
          body: true,
          enableHook: true,
          hookMode: true,
        },
      },
      logs: {
        orderBy: { updatedAt: 'desc' },
        include: {
          contact: { select: { name: true, phone: true } },
        },
      },
    },
  });
}

export async function deleteCampaignRecord(id: string) {
  return prisma.campaign.delete({ where: { id } });
}

export async function updateCampaignRecord(
  id: string,
  data: {
    name?: string;
    templateId?: string;
    groupId?: string | null;
    segmentId?: string | null;
    companyId?: string | null;
    delayMin?: number;
    delayMax?: number;
    batchSize?: number;
    batchCooldown?: number;
    startHour?: number;
    endHour?: number;
    allowedDays?: number[];
    saturdayStartHour?: number | null;
    saturdayEndHour?: number | null;
    sundayStartHour?: number | null;
    sundayEndHour?: number | null;
    instanceMode?: string;
    instanceNames?: string[];
  }
) {
  return prisma.campaign.update({
    where: { id },
    data: {
      name: data.name,
      templateId: data.templateId,
      groupId: data.groupId || null,
      segmentId: data.segmentId || null,
      companyId: data.companyId || null,
      delayMin: data.delayMin,
      delayMax: data.delayMax,
      batchSize: data.batchSize,
      batchCooldown: data.batchCooldown,
      startHour: data.startHour,
      endHour: data.endHour,
      allowedDays: data.allowedDays,
      saturdayStartHour: data.saturdayStartHour,
      saturdayEndHour: data.saturdayEndHour,
      sundayStartHour: data.sundayStartHour,
      sundayEndHour: data.sundayEndHour,
      instanceMode: data.instanceMode,
      instanceNames: data.instanceNames || [],
      updatedAt: new Date(),
    },
  });
}

export async function findCampaignWithSegmentAndGroup(id: string) {
  return prisma.campaign.findUnique({
    where: { id },
    include: { group: true, segment: true },
  });
}

export async function countConnectedCampaignInstances(
  instanceMode: string,
  instanceNames: string[]
): Promise<number> {
  if (instanceMode === 'SPECIFIC' && instanceNames.length > 0) {
    return prisma.whatsAppInstance.count({
      where: { name: { in: instanceNames }, status: 'CONNECTED' },
    });
  }
  return prisma.whatsAppInstance.count({ where: { status: 'CONNECTED' } });
}

export async function resolveCampaignTargetContacts(campaign: {
  segmentId: string | null;
  groupId: string | null;
  segment: { filters: unknown } | null;
}): Promise<Array<{ id: string }>> {
  if (campaign.segmentId && campaign.segment) {
    const rawFilters = campaign.segment.filters;
    const filters = (
      typeof rawFilters === 'string' ? JSON.parse(rawFilters) : rawFilters
    ) as SegmentFilters;
    return resolveContactsForSegment(filters);
  }
  if (campaign.groupId) {
    return prisma.contact.findMany({
      where: { groupId: campaign.groupId },
      select: { id: true },
    });
  }
  return [];
}

export async function prepareCampaignLogsForStart(
  campaignId: string,
  contacts: Array<{ id: string }>
) {
  const contactIds = contacts.map((c) => c.id);
  const blockedIds = await findBlockedContactIds(contactIds, campaignId);

  for (const contact of contacts) {
    const existing = await prisma.messageLog.findFirst({
      where: { campaignId, contactId: contact.id },
    });
    if (
      existing &&
      ['SENT', 'DELIVERED', 'READ', 'FAILED'].includes(existing.status)
    ) {
      continue;
    }
    if (
      existing &&
      existing.status === 'PENDING' &&
      !existing.error &&
      (existing.hookStatus === 'SENT' || existing.hookStatus === 'REPLIED')
    ) {
      continue;
    }
    if (!existing) {
      if (blockedIds.has(contact.id)) {
        await prisma.messageLog.create({
          data: {
            campaignId,
            contactId: contact.id,
            status: 'FAILED',
            error: 'Número bloqueado: opt-out ou falha de envio anterior',
          },
        });
        continue;
      }
      await prisma.messageLog.create({
        data: { campaignId, contactId: contact.id, status: 'PENDING' },
      });
    } else {
      await prisma.messageLog.update({
        where: { id: existing.id },
        data: { status: 'PENDING', error: null },
      });
    }
  }

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { template: { select: { enableHook: true, hookMode: true } } },
  });

  return prisma.messageLog.findFirst({
    where: buildDispatchablePendingWhere(campaignId, campaign?.template),
    orderBy: { updatedAt: 'asc' },
    include: { contact: true },
  });
}

export async function countPendingCampaignLogs(campaignId: string) {
  return prisma.messageLog.count({
    where: { campaignId, status: 'PENDING' },
  });
}

export async function setCampaignStatus(id: string, status: CampaignStatus) {
  return prisma.campaign.update({ where: { id }, data: { status } });
}

export async function cancelPendingCampaignLogs(campaignId: string) {
  return prisma.messageLog.updateMany({
    where: { campaignId, status: 'PENDING' },
    data: { status: 'FAILED', error: 'Campanha cancelada pelo usuário' },
  });
}

export async function fetchCampaignLogsForVariants(campaignId: string) {
  return prisma.messageLog.findMany({
    where: { campaignId, sentAt: { not: null } },
    select: {
      variantText: true,
      status: true,
      sentAt: true,
      deliveredAt: true,
      readAt: true,
      repliedAt: true,
      contact: { select: { name: true, phone: true } },
    },
  });
}

export async function fetchInboundReplyMessagesForWindow(
  phones: string[],
  minTs: number,
  maxTs: number
) {
  return prisma.chatMessage.findMany({
    where: {
      fromMe: false,
      timestamp: { gte: minTs, lte: maxTs },
      OR: [
        { phone: { in: phones } },
        { remoteJid: { in: phones.map((p) => `${p}@s.whatsapp.net`) } },
      ],
    },
    select: { phone: true, remoteJid: true, body: true, timestamp: true },
  });
}
