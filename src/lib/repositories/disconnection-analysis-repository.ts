import { prisma } from '@/lib/prisma';

export interface DisconnectionAnalysisItem {
  id: string;
  instanceName: string;
  profileName: string | null;
  currentStatus: string | null;
  currentDailyLimit: number | null;
  currentCampaignLimit: number | null;
  disconnectedAt: string;
  messagesSentToday: number;
  messagesSentWeek: number;
  proxy: string | null;
  averageSendIntervalSeconds: number | null;
  healthScore: number;
  dailyLimit: number;
  analysis: string;
  recommendations: string[];
}

export interface LatestChipDisconnection {
  disconnectedAt: string;
  messagesSentToday: number;
  messagesSentWeek: number;
  dailyLimit: number;
  averageSendIntervalSeconds: number | null;
  healthScore: number;
  analysis: string;
  recommendations: string[];
  totalDisconnections: number;
}

export interface DisconnectionSummaryStats {
  totalEvents: number;
  distinctChips: number;
  avgMessagesTodayAtDrop: number | null;
  minMessagesTodayAtDrop: number | null;
  maxMessagesTodayAtDrop: number | null;
}

const COLLAPSE_WINDOW_MS = 2 * 60 * 1000;

function parseRecommendations(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string');
}

export function collapseBurstDuplicates<
  T extends {
    instanceName: string;
    disconnectedAt: Date;
    messagesSentToday: number;
  },
>(rows: T[]): T[] {
  const result: T[] = [];
  const lastSeenByChip = new Map<string, { time: number; sentToday: number }>();

  for (const row of rows) {
    const time = row.disconnectedAt.getTime();
    const prev = lastSeenByChip.get(row.instanceName);
    if (
      prev &&
      prev.time - time < COLLAPSE_WINDOW_MS &&
      prev.sentToday === row.messagesSentToday
    ) {
      continue;
    }
    lastSeenByChip.set(row.instanceName, {
      time,
      sentToday: row.messagesSentToday,
    });
    result.push(row);
  }
  return result;
}

export function computeDisconnectionSummary(
  items: DisconnectionAnalysisItem[]
): DisconnectionSummaryStats {
  const distinctChips = new Set(items.map((i) => i.instanceName)).size;
  const nonZeroCounts = items
    .map((i) => i.messagesSentToday)
    .filter((count) => count > 0);

  if (nonZeroCounts.length === 0) {
    return {
      totalEvents: items.length,
      distinctChips,
      avgMessagesTodayAtDrop: null,
      minMessagesTodayAtDrop: null,
      maxMessagesTodayAtDrop: null,
    };
  }

  const sum = nonZeroCounts.reduce((acc, v) => acc + v, 0);
  return {
    totalEvents: items.length,
    distinctChips,
    avgMessagesTodayAtDrop: Math.round(sum / nonZeroCounts.length),
    minMessagesTodayAtDrop: Math.min(...nonZeroCounts),
    maxMessagesTodayAtDrop: Math.max(...nonZeroCounts),
  };
}

export async function listChipDisconnectionAnalyses(options: {
  instanceName?: string;
  companyId?: string | null;
  limit?: number;
}) {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 300);

  let allowedNames: string[] | undefined;
  if (options.companyId) {
    const companyInstances = await prisma.whatsAppInstance.findMany({
      where: { companyId: options.companyId },
      select: { name: true },
    });
    allowedNames = companyInstances.map((i) => i.name);
    if (allowedNames.length === 0) {
      return {
        analyses: [] as DisconnectionAnalysisItem[],
        summary: computeDisconnectionSummary([]),
        availableChips: [] as string[],
      };
    }
  }

  const where = {
    ...(options.instanceName
      ? { instanceName: options.instanceName }
      : allowedNames
        ? { instanceName: { in: allowedNames } }
        : {}),
  };

  if (
    options.instanceName &&
    allowedNames &&
    !allowedNames.includes(options.instanceName)
  ) {
    return {
      analyses: [] as DisconnectionAnalysisItem[],
      summary: computeDisconnectionSummary([]),
      availableChips: allowedNames,
    };
  }

  const [rawRows, instancesMeta, allChipNamesRows] = await Promise.all([
    prisma.chipDisconnectionAnalysis.findMany({
      where,
      orderBy: { disconnectedAt: 'desc' },
      take: limit * 3,
    }),
    prisma.whatsAppInstance.findMany({
      where: allowedNames ? { name: { in: allowedNames } } : undefined,
      select: {
        name: true,
        profileName: true,
        status: true,
        dailyLimitToday: true,
        campaignDailyLimit: true,
      },
    }),
    prisma.chipDisconnectionAnalysis.findMany({
      where: allowedNames ? { instanceName: { in: allowedNames } } : undefined,
      distinct: ['instanceName'],
      select: { instanceName: true },
      orderBy: { instanceName: 'asc' },
    }),
  ]);

  const metaByName = new Map(instancesMeta.map((m) => [m.name, m]));
  const dedupedRows = collapseBurstDuplicates(rawRows).slice(0, limit);

  const analyses: DisconnectionAnalysisItem[] = dedupedRows.map((row) => {
    const meta = metaByName.get(row.instanceName);
    return {
      id: row.id,
      instanceName: row.instanceName,
      profileName: meta?.profileName ?? null,
      currentStatus: meta?.status ?? null,
      currentDailyLimit: meta?.dailyLimitToday ?? null,
      currentCampaignLimit: meta?.campaignDailyLimit ?? null,
      disconnectedAt: row.disconnectedAt.toISOString(),
      messagesSentToday: row.messagesSentToday,
      messagesSentWeek: row.messagesSentWeek,
      proxy: row.proxy,
      averageSendIntervalSeconds: row.averageSendIntervalSeconds,
      healthScore: row.healthScore,
      dailyLimit: row.dailyLimit,
      analysis: row.analysis,
      recommendations: parseRecommendations(row.recommendations),
    };
  });

  const chipNamesSet = new Set<string>([
    ...instancesMeta.map((m) => m.name),
    ...allChipNamesRows.map((r) => r.instanceName),
  ]);

  return {
    analyses,
    summary: computeDisconnectionSummary(analyses),
    availableChips: Array.from(chipNamesSet).sort((a, b) =>
      a.localeCompare(b, 'pt-BR')
    ),
  };
}

export async function findLatestDisconnectionByInstances(
  instanceNames: string[]
): Promise<Record<string, LatestChipDisconnection>> {
  if (
    instanceNames.length === 0 ||
    typeof prisma.chipDisconnectionAnalysis?.findMany !== 'function'
  ) {
    return {};
  }

  const rows = await prisma.chipDisconnectionAnalysis.findMany({
    where: { instanceName: { in: instanceNames } },
    orderBy: { disconnectedAt: 'desc' },
  });

  const deduped = collapseBurstDuplicates(rows);
  const groupedCount = new Map<string, number>();
  const latestRowByChip = new Map<string, (typeof deduped)[number]>();

  for (const row of deduped) {
    groupedCount.set(
      row.instanceName,
      (groupedCount.get(row.instanceName) ?? 0) + 1
    );
    if (!latestRowByChip.has(row.instanceName)) {
      latestRowByChip.set(row.instanceName, row);
    }
  }

  const result: Record<string, LatestChipDisconnection> = {};
  for (const [name, latest] of latestRowByChip.entries()) {
    result[name] = {
      disconnectedAt: latest.disconnectedAt.toISOString(),
      messagesSentToday: latest.messagesSentToday,
      messagesSentWeek: latest.messagesSentWeek,
      dailyLimit: latest.dailyLimit,
      averageSendIntervalSeconds: latest.averageSendIntervalSeconds,
      healthScore: latest.healthScore,
      analysis: latest.analysis,
      recommendations: parseRecommendations(latest.recommendations),
      totalDisconnections: groupedCount.get(name) ?? 1,
    };
  }
  return result;
}
