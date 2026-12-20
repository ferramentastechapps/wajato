import {
  getAnalyticsPeriodDays,
  type AnalyticsPeriod,
} from '@/lib/analytics/periods';

export interface DailyMetricPoint {
  date: string;
  label?: string;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
}

export interface DailyHistoryLogLike {
  status: string;
  hookStatus?: string | null;
  sentAt?: Date | null;
  hookSentAt?: Date | null;
  deliveredAt?: Date | null;
  readAt?: Date | null;
  updatedAt: Date;
}

type DailyCountsBucket = {
  sent: number;
  delivered: number;
  read: number;
  failed: number;
};

const BRAZIL_TZ = 'America/Sao_Paulo';

export function toBrazilDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BRAZIL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function getBrazilHour(date: Date): number {
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: BRAZIL_TZ,
    hour: '2-digit',
    hour12: false,
  }).format(date);
  const h = parseInt(formatted, 10);
  return Number.isFinite(h) ? h % 24 : 0;
}

function resolveDailyLogBucketField(
  log: DailyHistoryLogLike
): { eventDate: Date; field: keyof DailyCountsBucket } | null {
  const isHookSentPending =
    log.status === 'PENDING' && log.hookStatus === 'SENT';
  const eventDate = isHookSentPending
    ? (log.hookSentAt ?? log.updatedAt)
    : (log.sentAt ?? log.hookSentAt ?? log.updatedAt);
  if (!eventDate) return null;

  if (isHookSentPending) {
    const field: keyof DailyCountsBucket = log.readAt
      ? 'read'
      : log.deliveredAt
        ? 'delivered'
        : 'sent';
    return { eventDate, field };
  }
  if (log.status === 'SENT') return { eventDate, field: 'sent' };

  const statusFieldMap: Partial<Record<string, keyof DailyCountsBucket>> = {
    DELIVERED: 'delivered',
    READ: 'read',
    FAILED: 'failed',
  };
  const field = statusFieldMap[log.status];
  return field ? { eventDate, field } : null;
}

function buildDayRangeHistory(
  recentLogs: DailyHistoryLogLike[],
  numDays: number,
  now: Date = new Date()
): DailyMetricPoint[] {
  const dailyHistory: Record<string, DailyCountsBucket> = {};

  for (let i = numDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    dailyHistory[toBrazilDateKey(d)] = {
      sent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
    };
  }

  for (const log of recentLogs) {
    const resolved = resolveDailyLogBucketField(log);
    if (!resolved) continue;
    const bucket = dailyHistory[toBrazilDateKey(resolved.eventDate)];
    if (bucket) bucket[resolved.field]++;
  }

  return Object.entries(dailyHistory)
    .map(([date, counts]) => ({ date, ...counts }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function buildHourlyTodayHistory(
  logs: DailyHistoryLogLike[],
  now: Date = new Date()
): DailyMetricPoint[] {
  const todayKey = toBrazilDateKey(now);
  const buckets: DailyCountsBucket[] = Array.from({ length: 24 }, () => ({
    sent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
  }));

  for (const log of logs) {
    const resolved = resolveDailyLogBucketField(log);
    if (!resolved || toBrazilDateKey(resolved.eventDate) !== todayKey) continue;
    buckets[getBrazilHour(resolved.eventDate)][resolved.field]++;
  }

  return buckets.map((counts, hour) => ({
    date: todayKey,
    label: `${String(hour).padStart(2, '0')}h`,
    ...counts,
  }));
}

function buildMonthlyHistory(
  logs: DailyHistoryLogLike[],
  monthsBack: number,
  now: Date = new Date()
): DailyMetricPoint[] {
  const [curY, curM] = toBrazilDateKey(now).split('-').map(Number);
  const monthly: Record<string, DailyCountsBucket> = {};

  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(curY, curM - 1 - i, 15));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    monthly[`${y}-${m}`] = { sent: 0, delivered: 0, read: 0, failed: 0 };
  }

  for (const log of logs) {
    const resolved = resolveDailyLogBucketField(log);
    if (!resolved) continue;
    const monthKey = toBrazilDateKey(resolved.eventDate).slice(0, 7);
    if (!monthly[monthKey] && monthsBack >= 12) {
      monthly[monthKey] = { sent: 0, delivered: 0, read: 0, failed: 0 };
    }
    const bucket = monthly[monthKey];
    if (bucket) bucket[resolved.field]++;
  }

  const fmtMonth = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    month: 'short',
    year: '2-digit',
  });

  return Object.entries(monthly)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, counts]) => ({
      date: `${monthKey}-01`,
      label: fmtMonth.format(new Date(`${monthKey}-15T12:00:00Z`)),
      ...counts,
    }));
}

export function buildDailyHistory(
  recentLogs: DailyHistoryLogLike[],
  now: Date = new Date()
): DailyMetricPoint[] {
  return buildDayRangeHistory(recentLogs, 7, now);
}

export function buildPeriodVolumeHistory(
  logs: DailyHistoryLogLike[],
  period: AnalyticsPeriod,
  now: Date = new Date()
): DailyMetricPoint[] {
  if (period === '1') return buildHourlyTodayHistory(logs, now);
  if (period === '7' || period === '30' || period === '90') {
    return buildDayRangeHistory(logs, getAnalyticsPeriodDays(period) ?? 7, now);
  }
  return buildMonthlyHistory(logs, 12, now);
}
