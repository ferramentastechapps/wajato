import { prisma } from '@/lib/prisma';

export async function getDashboardOverview(startOfToday: Date) {
  const [
    totalContacts,
    totalCampaigns,
    totalSent,
    totalFailed,
    sentToday,
    pendingMessages,
    rawRecentCampaigns,
  ] = await Promise.all([
    prisma.contact.count(),
    prisma.campaign.count(),
    prisma.messageLog.count({
      where: {
        OR: [
          { status: { in: ['SENT', 'DELIVERED', 'READ'] } },
          { status: 'PENDING', hookStatus: 'SENT' },
        ],
      },
    }),
    prisma.messageLog.count({ where: { status: 'FAILED' } }),
    prisma.messageLog.count({
      where: {
        OR: [
          {
            status: { in: ['SENT', 'DELIVERED', 'READ'] },
            OR: [
              { sentAt: { gte: startOfToday } },
              { sentAt: null, updatedAt: { gte: startOfToday } },
            ],
          },
          {
            status: 'PENDING',
            hookStatus: 'SENT',
            hookSentAt: { gte: startOfToday },
          },
        ],
      },
    }),
    prisma.messageLog.count({
      where: { status: 'PENDING', NOT: { hookStatus: 'SENT' } },
    }),
    prisma.campaign.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        group: { select: { name: true } },
        logs: { select: { status: true } },
      },
    }),
  ]);

  return {
    totalContacts,
    totalCampaigns,
    totalSent,
    totalFailed,
    sentToday,
    pendingMessages,
    rawRecentCampaigns,
  };
}
