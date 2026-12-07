import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function findInstanceForAutoWarmup(name: string) {
  return prisma.whatsAppInstance.findUnique({ where: { name } });
}

export async function findActiveWarmupForInstance(sourceInstance: string) {
  return prisma.warmupCampaign.findFirst({
    where: {
      sourceInstance,
      status: { in: ['RUNNING', 'PAUSED'] },
    },
  });
}

export async function findConnectedPartnerPhones(excludeInstanceName: string) {
  return prisma.whatsAppInstance.findMany({
    where: {
      status: 'CONNECTED',
      phone: { not: null },
      name: { not: excludeInstanceName },
    },
    select: { phone: true },
  });
}

export async function createAutoWarmupCampaign(
  instanceName: string,
  phones: string[]
) {
  return prisma.warmupCampaign.create({
    data: {
      name: `Auto: ${instanceName}`,
      sourceInstance: instanceName,
      targetInstance: null,
      targetPhone: phones[0],
      targetPhones: phones.join(','),
      isGroup: false,
      isPrimaryContact: true,
      stage: 'FOUNDATION',
      continuousMode: true,
      totalDays: 30,
      currentDay: 1,
      targetMsgsToday: 5,
      initialMsgsPerDay: 5,
      maxMsgsPerDay: 150,
      startHour: 8,
      endHour: 22,
      morningQuota: 2,
      afternoonQuota: 2,
      eveningQuota: 1,
    },
  });
}

export async function listWarmupPoolsWithCount() {
  return prisma.warmupPool.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { logs: true } } },
  });
}

export async function getWarmupPoolLogMetrics(
  poolId: string,
  todayStart: Date
) {
  const [lastLog, successLogs, msgsToday, typeStats] = await Promise.all([
    prisma.warmupPoolLog.findFirst({
      where: { poolId },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.warmupPoolLog.count({
      where: { poolId, status: 'SENT' },
    }),
    prisma.warmupPoolLog.count({
      where: { poolId, createdAt: { gte: todayStart } },
    }),
    prisma.warmupPoolLog.groupBy({
      by: ['messageType'],
      where: { poolId },
      _count: { id: true },
    }),
  ]);

  return { lastLog, successLogs, msgsToday, typeStats };
}

export async function findInstancesByNames(names: string[]) {
  return prisma.whatsAppInstance.findMany({
    where: { name: { in: names } },
  });
}

export async function createWarmupPoolRecord(
  data: Prisma.WarmupPoolCreateInput
) {
  return prisma.warmupPool.create({ data });
}

export async function findWarmupPoolDetails(id: string) {
  return prisma.warmupPool.findUnique({
    where: { id },
    include: {
      logs: {
        orderBy: { createdAt: 'asc' },
        take: 150,
      },
    },
  });
}

export async function findWarmupPoolById(id: string) {
  return prisma.warmupPool.findUnique({ where: { id } });
}

export async function updateWarmupPoolRecord(
  id: string,
  data: Prisma.WarmupPoolUpdateInput
) {
  return prisma.warmupPool.update({ where: { id }, data });
}

export async function deleteWarmupPoolRecord(id: string) {
  return prisma.warmupPool.delete({ where: { id } });
}

export async function findWarmupPoolForStats(id: string) {
  return prisma.warmupPool.findUnique({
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

export async function findWarmupPoolLogsForStats(poolId: string) {
  return prisma.warmupPoolLog.findMany({
    where: { poolId },
    select: {
      createdAt: true,
      status: true,
      messageType: true,
    },
    orderBy: { createdAt: 'asc' },
  });
}
