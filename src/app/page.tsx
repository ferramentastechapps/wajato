import { redirect } from 'next/navigation';
import DashboardView from '@/components/dashboard/DashboardView';
import { getSessionUser } from '@/lib/auth';
import { getDashboardOverview } from '@/lib/repositories/dashboard-repository';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const {
    totalContacts,
    totalCampaigns,
    totalSent,
    totalFailed,
    sentToday,
    pendingMessages,
    rawRecentCampaigns,
  } = await getDashboardOverview(startOfToday);

  const totalAttempts = totalSent + totalFailed;
  const successRate =
    totalAttempts > 0 ? (totalSent / totalAttempts) * 100 : 100;

  const recentCampaigns = rawRecentCampaigns.map((camp) => {
    const totalLogs = camp.logs.length;
    const sentLogs = camp.logs.filter((log) =>
      ['SENT', 'DELIVERED', 'READ'].includes(log.status)
    ).length;

    return {
      id: camp.id,
      name: camp.name,
      groupName: camp.group?.name || 'Sem grupo',
      status: camp.status,
      sentCount: sentLogs,
      totalCount: totalLogs,
      createdAt: camp.createdAt.toISOString(),
    };
  });

  const stats = {
    totalContacts,
    totalCampaigns,
    totalSent,
    successRate,
    sentToday,
    pendingMessages,
  };

  return (
    <DashboardView initialStats={stats} initialCampaigns={recentCampaigns} />
  );
}
