import { prisma } from '@/lib/prisma';
import { getInstanceDailyCount } from '@/lib/warmup-rate-limiter';

export interface DailyMetricPoint {
  date: string;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
}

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

function buildDailyHistory(
  recentLogs: Array<{ status: string; updatedAt: Date }>
): DailyMetricPoint[] {
  const dailyHistory: Record<
    string,
    { sent: number; delivered: number; read: number; failed: number }
  > = {};

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dailyHistory[d.toISOString().split('T')[0]] = {
      sent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
    };
  }

  for (const log of recentLogs) {
    if (!log.updatedAt) continue;
    const dateStr = log.updatedAt.toISOString().split('T')[0];
    const bucket = dailyHistory[dateStr];
    if (!bucket) continue;

    if (log.status === 'SENT') bucket.sent++;
    else if (log.status === 'DELIVERED') bucket.delivered++;
    else if (log.status === 'READ') bucket.read++;
    else if (log.status === 'FAILED') bucket.failed++;
  }

  return Object.entries(dailyHistory)
    .map(([date, counts]) => ({ date, ...counts }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function fetchDashboardMetrics() {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [
    logsGroupByStatus,
    failedLogs,
    campaignsCount,
    contactsCount,
    exportLogs,
    recentLogs,
    chipPerformance,
  ] = await Promise.all([
    prisma.messageLog.groupBy({ by: ['status'], _count: { id: true } }),
    prisma.messageLog.findMany({
      where: { status: 'FAILED' },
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
      orderBy: { updatedAt: 'desc' },
      include: {
        contact: { select: { name: true, phone: true } },
        campaign: { select: { name: true } },
      },
      take: 1000,
    }),
    prisma.messageLog.findMany({
      where: {
        updatedAt: { gte: sevenDaysAgo },
        status: { in: ['SENT', 'DELIVERED', 'READ', 'FAILED'] },
      },
      select: { status: true, updatedAt: true },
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
    statusCounts,
    campaignsCount,
    contactsCount,
    failedLogs,
    exportLogs,
    dailyHistory: buildDailyHistory(recentLogs),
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
