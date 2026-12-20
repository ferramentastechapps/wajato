import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  buildPeriodSinceDate,
  type AnalyticsPeriod,
} from '@/lib/analytics/periods';
import { fetchConversionMetrics } from '@/lib/repositories/conversion-metrics-repository';
import { getInstanceDailyCount } from '@/lib/warmup-rate-limiter';
import {
  buildDailyHistory,
  buildPeriodVolumeHistory,
  toBrazilDateKey,
  type DailyHistoryLogLike,
  type DailyMetricPoint,
} from './ops-volume-history';

export {
  buildDailyHistory,
  buildPeriodVolumeHistory,
  toBrazilDateKey,
  type DailyHistoryLogLike,
  type DailyMetricPoint,
};

export interface NotificationFeedItem {
  id: string;
  title: string;
  description: string;
  type: 'WARNING' | 'SUCCESS' | 'ERROR';
  createdAt: string;
}

export async function pingPostgres(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}

function buildPeriodLogDateFilter(
  sinceDate: Date | null
): Prisma.MessageLogWhereInput {
  if (!sinceDate) return {};
  return {
    OR: [
      { sentAt: { gte: sinceDate } },
      { sentAt: null, hookSentAt: { gte: sinceDate } },
      { sentAt: null, hookSentAt: null, updatedAt: { gte: sinceDate } },
    ],
  };
}

export async function fetchDashboardMetrics(period: AnalyticsPeriod = 'all') {
  const sinceDate = buildPeriodSinceDate(period);
  const periodLogFilter = buildPeriodLogDateFilter(sinceDate);
  const historySinceDate =
    sinceDate ?? buildPeriodSinceDate('365') ?? undefined;

  const [
    logsGroupByStatus,
    hookSentPendingLogs,
    failedLogs,
    campaignsCount,
    contactsCount,
    exportLogs,
    recentLogs,
    chipPerformance,
    conversion,
  ] = await Promise.all([
    prisma.messageLog.groupBy({
      by: ['status'],
      where: periodLogFilter,
      _count: { id: true },
    }),
    prisma.messageLog.findMany({
      where: {
        status: 'PENDING',
        hookStatus: 'SENT',
        ...(sinceDate ? { hookSentAt: { gte: sinceDate } } : {}),
      },
      select: { deliveredAt: true, readAt: true },
    }),
    prisma.messageLog.findMany({
      where: { status: 'FAILED', ...periodLogFilter },
      take: 50,
      orderBy: { updatedAt: 'desc' },
      include: {
        contact: { select: { name: true, phone: true } },
        campaign: { select: { name: true } },
      },
    }),
    prisma.campaign.count(),
    prisma.contact.count(),
    prisma.messageLog.findMany({
      where: periodLogFilter,
      orderBy: { updatedAt: 'desc' },
      include: {
        contact: { select: { name: true, phone: true } },
        campaign: { select: { name: true } },
      },
      take: 1000,
    }),
    prisma.messageLog.findMany({
      where: {
        OR: [
          {
            status: { in: ['SENT', 'DELIVERED', 'READ', 'FAILED'] },
            ...(historySinceDate
              ? {
                  OR: [
                    { sentAt: { gte: historySinceDate } },
                    { sentAt: null, updatedAt: { gte: historySinceDate } },
                  ],
                }
              : {}),
          },
          {
            status: 'PENDING',
            hookStatus: 'SENT',
            ...(historySinceDate
              ? { hookSentAt: { gte: historySinceDate } }
              : {}),
          },
        ],
      },
      select: {
        status: true,
        hookStatus: true,
        sentAt: true,
        hookSentAt: true,
        deliveredAt: true,
        readAt: true,
        updatedAt: true,
      },
    }),
    prisma.whatsAppInstance.findMany({
      orderBy: { dailyMsgCount: 'desc' },
      select: {
        name: true,
        phone: true,
        status: true,
        dailyMsgCount: true,
        healthScore: true,
        profileName: true,
      },
    }),
    fetchConversionMetrics({ period }),
  ]);

  const statusCounts = {
    PENDING: 0,
    SENT: 0,
    DELIVERED: 0,
    READ: 0,
    FAILED: 0,
  };
  for (const item of logsGroupByStatus) {
    statusCounts[item.status as keyof typeof statusCounts] = item._count.id;
  }
  statusCounts.PENDING = Math.max(
    0,
    statusCounts.PENDING - hookSentPendingLogs.length
  );
  for (const hookLog of hookSentPendingLogs) {
    if (hookLog.readAt) statusCounts.READ++;
    else if (hookLog.deliveredAt) statusCounts.DELIVERED++;
    else statusCounts.SENT++;
  }

  const mergedChipPerformance = await Promise.all(
    chipPerformance.map(async (chip) => {
      const redisDaily = await getInstanceDailyCount(chip.name).catch(() => 0);
      return {
        ...chip,
        dailyMsgCount: Math.max(chip.dailyMsgCount, redisDaily),
      };
    })
  );
  mergedChipPerformance.sort((a, b) => b.dailyMsgCount - a.dailyMsgCount);

  return {
    period,
    statusCounts,
    conversion,
    campaignsCount,
    contactsCount,
    failedLogs,
    exportLogs,
    dailyHistory: buildPeriodVolumeHistory(recentLogs, period),
    chipPerformance: mergedChipPerformance,
  };
}

export async function fetchNotificationsSince(
  lastCleared: Date
): Promise<NotificationFeedItem[]> {
  const [disconnectedInstances, completedCampaigns, failedMessages] =
    await Promise.all([
      prisma.whatsAppInstance.findMany({
        where: { status: 'DISCONNECTED', updatedAt: { gte: lastCleared } },
        select: { id: true, name: true, updatedAt: true },
        take: 5,
      }),
      prisma.campaign.findMany({
        where: { status: 'COMPLETED', updatedAt: { gte: lastCleared } },
        select: { id: true, name: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 5,
      }),
      prisma.messageLog.findMany({
        where: { status: 'FAILED', updatedAt: { gte: lastCleared } },
        select: {
          id: true,
          error: true,
          updatedAt: true,
          contact: { select: { name: true, phone: true } },
          campaign: { select: { name: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 5,
      }),
    ]);

  const notifications: NotificationFeedItem[] = [];

  for (const inst of disconnectedInstances) {
    notifications.push({
      id: `inst-${inst.id}-${inst.updatedAt.getTime()}`,
      title: 'Chip Desconectado ⚠️',
      description: `A instância "${inst.name}" perdeu a conexão com o WhatsApp.`,
      type: 'WARNING',
      createdAt: inst.updatedAt.toISOString(),
    });
  }

  for (const camp of completedCampaigns) {
    notifications.push({
      id: `camp-${camp.id}-${camp.updatedAt.getTime()}`,
      title: 'Campanha Concluída ✅',
      description: `A campanha "${camp.name}" finalizou todos os disparos programados.`,
      type: 'SUCCESS',
      createdAt: camp.updatedAt.toISOString(),
    });
  }

  for (const msg of failedMessages) {
    notifications.push({
      id: `msg-${msg.id}-${msg.updatedAt.getTime()}`,
      title: 'Falha no Disparo ❌',
      description: `Erro ao enviar para ${msg.contact.name || msg.contact.phone}: ${msg.error || 'Erro desconhecido'}. (Campanha: ${msg.campaign.name})`,
      type: 'ERROR',
      createdAt: msg.updatedAt.toISOString(),
    });
  }

  notifications.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return notifications;
}
