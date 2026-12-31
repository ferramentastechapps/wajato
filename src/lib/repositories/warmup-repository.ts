import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function findWarmupCampaignSourceInstance(id: string) {
  return prisma.warmupCampaign.findUnique({
    where: { id },
    select: { sourceInstance: true, isGroup: true },
  });
}

export async function listWarmupLogsForChat(campaignId: string) {
  return prisma.warmupLog.findMany({
    where: {
      campaignId,
      NOT: { toPhone: 'STATUS' },
    },
    orderBy: { createdAt: 'asc' },
  });
}

export async function findWarmupCampaignDetails(id: string) {
  return prisma.warmupCampaign.findUnique({
    where: { id },
    include: {
      logs: {
        orderBy: { createdAt: 'asc' },
        take: 100,
      },
      _count: { select: { logs: true } },
    },
  });
}

export async function findWarmupCampaignById(id: string) {
  return prisma.warmupCampaign.findUnique({ where: { id } });
}

export async function updateWarmupCampaignRecord(
  id: string,
  data: Prisma.WarmupCampaignUpdateInput
) {
  return prisma.warmupCampaign.update({ where: { id }, data });
}

export async function deleteWarmupCampaignRecord(id: string) {
  return prisma.warmupCampaign.delete({ where: { id } });
}

export async function findWarmupCampaignForStats(id: string) {
  return prisma.warmupCampaign.findUnique({
    where: { id },
    select: {
      id: true,
      currentDay: true,
      totalDays: true,
      heatScore: true,
      msgsSentToday: true,
      targetMsgsToday: true,
      createdAt: true,
    },
  });
}

export async function findWarmupLogsForStats(campaignId: string) {
  return prisma.warmupLog.findMany({
    where: { campaignId },
    select: {
      createdAt: true,
      status: true,
      messageType: true,
    },
    orderBy: { createdAt: 'asc' },
  });
}

export async function listWarmupInstancesOrdered() {
  return prisma.whatsAppInstance.findMany({
    orderBy: [{ status: 'asc' }, { healthScore: 'desc' }],
  });
}

export async function listWarmupCampaignsWithCount() {
  return prisma.warmupCampaign.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { logs: true } } },
  });
}

export async function getWarmupCampaignLogMetrics(
  campaignId: string,
  todayStart: Date
) {
  const [lastLog, lastLogs, successLogs, msgsToday, typeStats] =
    await Promise.all([
      prisma.warmupLog.findFirst({
        where: { campaignId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.warmupLog.findMany({
        where: { campaignId },
        orderBy: { createdAt: 'desc' },
        take: 3,
      }),
      prisma.warmupLog.count({
        where: { campaignId, status: 'SENT' },
      }),
      prisma.warmupLog.count({
        where: { campaignId, createdAt: { gte: todayStart } },
      }),
      prisma.warmupLog.groupBy({
        by: ['messageType'],
        where: { campaignId },
        _count: { id: true },
      }),
    ]);

  return { lastLog, lastLogs, successLogs, msgsToday, typeStats };
}

export async function countWarmupCampaignsBySource(sourceInstance: string) {
  return prisma.warmupCampaign.count({ where: { sourceInstance } });
}

export async function createWarmupCampaignRecord(
  data: Prisma.WarmupCampaignCreateInput
) {
  return prisma.warmupCampaign.create({ data });
}

export async function findWarmupChipsConnectionStatus(names: string[]) {
  if (names.length === 0) return [];
  return prisma.whatsAppInstance.findMany({
    where: { name: { in: names } },
    select: { name: true, status: true },
  });
}
