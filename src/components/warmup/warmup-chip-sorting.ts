import {
  computeChipStageMetrics,
  type ChipConversationRow,
  type ChipGroupSummary,
  type ChipStageMetrics,
} from './warmup-chip-grouping';
import type { WarmupCampaign, WhatsAppInst } from './warmup-page-types';

export interface ChipGroupEntry {
  instanceName: string;
  ownCampaigns: WarmupCampaign[];
  summary: ChipGroupSummary;
}

export type ChipSortOption =
  | 'active_first'
  | 'most_conversations'
  | 'least_conversations'
  | 'most_msgs_today'
  | 'most_msgs_total'
  | 'alpha_asc'
  | 'alpha_desc'
  | 'highest_heat'
  | 'most_cold_free'
  | 'recent_activity'
  | 'failures_first';

export const CHIP_SORT_OPTIONS: ReadonlyArray<{
  value: ChipSortOption;
  label: string;
}> = [
  { value: 'active_first', label: 'Ativos primeiro (Padrão)' },
  { value: 'most_conversations', label: 'Mais conversas' },
  { value: 'least_conversations', label: 'Menos conversas' },
  { value: 'most_msgs_today', label: 'Mais mensagens hoje' },
  { value: 'most_msgs_total', label: 'Mais mensagens enviadas (total)' },
  { value: 'alpha_asc', label: 'Ordem alfabética (A → Z)' },
  { value: 'alpha_desc', label: 'Ordem alfabética (Z → A)' },
  { value: 'highest_heat', label: 'Maior Heat (Maturação)' },
  { value: 'most_cold_free', label: 'Mais frias livres' },
  { value: 'recent_activity', label: 'Atividade mais recente' },
  { value: 'failures_first', label: 'Com falhas primeiro' },
];

const STAGE_RANK: Record<ChipStageMetrics['currentStage'], number> = {
  FOUNDATION: 0,
  EXPANSION: 1,
  MATURED: 2,
};

interface SortDecoratedEntry {
  entry: ChipGroupEntry;
  connectionRank: number;
  metrics: ChipStageMetrics;
  totalMsgsSent: number;
  lastActivityMs: number;
  failureScore: number;
  stageRank: number;
}

function getConnectionRank(inst: WhatsAppInst | undefined): number {
  if (inst?.status === 'CONNECTED') return 0;
  if (inst?.status === 'INITIALIZING') return 1;
  return 2;
}

function getLatestActivityMs(rows: ChipConversationRow[]): number {
  let latest = 0;
  for (const row of rows) {
    const raw =
      row.campaign.stats?.lastMessage?.at ?? row.campaign.lastMessageAt;
    if (!raw) continue;
    const ms = Date.parse(raw);
    if (Number.isFinite(ms) && ms > latest) latest = ms;
  }
  return latest;
}

function getFailureScore(rows: ChipConversationRow[]): number {
  let score = 0;
  for (const row of rows) {
    const consecutive = row.campaign.stats?.consecutiveFailures ?? 0;
    score += consecutive >= 3 ? 1000 + consecutive : consecutive;
  }
  return score;
}

function compareAlpha(a: string, b: string): number {
  return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
}

function chainComparators(
  a: SortDecoratedEntry,
  b: SortDecoratedEntry,
  diffs: number[]
): number {
  for (const diff of diffs) {
    if (diff !== 0) return diff;
  }
  return compareAlpha(a.entry.instanceName, b.entry.instanceName);
}

type EntryComparator = (a: SortDecoratedEntry, b: SortDecoratedEntry) => number;

const SORT_COMPARATORS: Record<ChipSortOption, EntryComparator> = {
  active_first: (a, b) =>
    chainComparators(a, b, [
      (a.entry.summary.runningCount > 0 ? 0 : 1) -
        (b.entry.summary.runningCount > 0 ? 0 : 1),
      b.entry.summary.runningCount - a.entry.summary.runningCount,
      b.entry.summary.rows.length - a.entry.summary.rows.length,
    ]),
  most_conversations: (a, b) =>
    chainComparators(a, b, [
      b.entry.summary.rows.length - a.entry.summary.rows.length,
      b.entry.summary.runningCount - a.entry.summary.runningCount,
    ]),
  least_conversations: (a, b) =>
    chainComparators(a, b, [
      a.entry.summary.rows.length - b.entry.summary.rows.length,
    ]),
  most_msgs_today: (a, b) =>
    chainComparators(a, b, [
      b.metrics.chipTotalMsgsToday - a.metrics.chipTotalMsgsToday,
      b.totalMsgsSent - a.totalMsgsSent,
    ]),
  most_msgs_total: (a, b) =>
    chainComparators(a, b, [
      b.totalMsgsSent - a.totalMsgsSent,
      b.metrics.chipTotalMsgsToday - a.metrics.chipTotalMsgsToday,
    ]),
  alpha_asc: (a, b) => compareAlpha(a.entry.instanceName, b.entry.instanceName),
  alpha_desc: (a, b) =>
    compareAlpha(b.entry.instanceName, a.entry.instanceName),
  highest_heat: (a, b) =>
    chainComparators(a, b, [
      b.metrics.realChipHeat - a.metrics.realChipHeat,
      b.stageRank - a.stageRank,
      b.metrics.chipTotalMsgsToday - a.metrics.chipTotalMsgsToday,
    ]),
  most_cold_free: (a, b) =>
    chainComparators(a, b, [
      b.metrics.coldRemaining - a.metrics.coldRemaining,
      b.metrics.realChipHeat - a.metrics.realChipHeat,
    ]),
  recent_activity: (a, b) =>
    chainComparators(a, b, [b.lastActivityMs - a.lastActivityMs]),
  failures_first: (a, b) =>
    chainComparators(a, b, [
      b.failureScore - a.failureScore,
      b.entry.summary.pausedCount - a.entry.summary.pausedCount,
    ]),
};

/**
 * Sorts chip groups according to the selected criterion while keeping offline
 * chips grouped below connected chips.
 */
export function sortChipGroups(
  entries: ChipGroupEntry[],
  instances: WhatsAppInst[],
  sortBy: ChipSortOption
): ChipGroupEntry[] {
  const instByName = new Map(instances.map((i) => [i.name, i]));
  const comparator = SORT_COMPARATORS[sortBy] ?? SORT_COMPARATORS.active_first;

  const decorated: SortDecoratedEntry[] = entries.map((entry) => {
    const inst = instByName.get(entry.instanceName);
    const metrics = computeChipStageMetrics(entry.ownCampaigns, inst);
    const totalMsgsSent = entry.ownCampaigns.reduce(
      (acc, c) =>
        acc + Math.max(c.msgsSentToday || 0, c.stats?.successful ?? 0),
      0
    );
    return {
      entry,
      connectionRank: getConnectionRank(inst),
      metrics,
      totalMsgsSent,
      lastActivityMs: getLatestActivityMs(entry.summary.rows),
      failureScore: getFailureScore(entry.summary.rows),
      stageRank: STAGE_RANK[metrics.currentStage],
    };
  });

  decorated.sort((a, b) => {
    if (a.connectionRank !== b.connectionRank) {
      return a.connectionRank - b.connectionRank;
    }
    return comparator(a, b);
  });

  return decorated.map((d) => d.entry);
}
