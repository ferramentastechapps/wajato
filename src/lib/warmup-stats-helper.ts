interface WarmupLogEntry {
  createdAt: Date;
  status: string;
  messageType: string | null;
}

export function aggregateWarmupLogStats(logs: WarmupLogEntry[]) {
  const dayMap = new Map<
    string,
    { sent: number; failed: number; types: Record<string, number> }
  >();
  const typeBreakdown: Record<string, number> = {};
  let totalSent = 0;

  for (const log of logs) {
    const dayKey = log.createdAt.toISOString().split('T')[0];
    const entry = dayMap.get(dayKey) || { sent: 0, failed: 0, types: {} };
    if (log.status === 'SENT') {
      entry.sent++;
      totalSent++;
    } else {
      entry.failed++;
    }

    const type = log.messageType || 'TEXT';
    entry.types[type] = (entry.types[type] || 0) + 1;
    typeBreakdown[type] = (typeBreakdown[type] || 0) + 1;
    dayMap.set(dayKey, entry);
  }

  const dailyStats = Array.from(dayMap.entries()).map(([date, data]) => {
    const total = data.sent + data.failed;
    return {
      date,
      sent: data.sent,
      failed: data.failed,
      total,
      successRate: total > 0 ? Math.round((data.sent / total) * 100) : 0,
      types: data.types,
    };
  });

  const totalFailed = logs.length - totalSent;
  return {
    totals: {
      sent: totalSent,
      failed: totalFailed,
      total: logs.length,
      successRate:
        logs.length > 0 ? Math.round((totalSent / logs.length) * 100) : 0,
    },
    typeBreakdown,
    dailyStats,
  };
}
