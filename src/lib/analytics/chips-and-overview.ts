import {
  average,
  computeResponseSeconds,
  getBrtHour,
  isContactReached,
  isDeliveredStatus,
  isReadStatus,
  median,
  rate,
} from './helpers';
import {
  UNKNOWN_CHIP_LABEL,
  type AnalyticsChipMeta,
  type AnalyticsLogInput,
  type AnalyticsOverview,
  type ChipAnalyticsItem,
  type ChipTemplateCrossItem,
  type HookVariantStatItem,
  type HourlyPerformancePoint,
  type TemplateAnalyticsItem,
} from './types';

interface MutableChip {
  chipName: string;
  isLegacyUnknown: boolean;
  contactsReached: number;
  mainSent: number;
  hookSent: number;
  delivered: number;
  read: number;
  failed: number;
  hookReplies: number;
  mainReplies: number;
  totalReplies: number;
  optOuts: number;
  responseTimes: number[];
}

interface MatrixEntry {
  chipName: string;
  templateId: string;
  templateName: string;
  contactsReached: number;
  mainSent: number;
  hookSent: number;
  read: number;
  totalReplies: number;
}

function ensureMutableChip(
  byChip: Map<string, MutableChip>,
  chipName: string
): MutableChip {
  const existing = byChip.get(chipName);
  if (existing) return existing;
  const created: MutableChip = {
    chipName,
    isLegacyUnknown: chipName === UNKNOWN_CHIP_LABEL,
    contactsReached: 0,
    mainSent: 0,
    hookSent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
    hookReplies: 0,
    mainReplies: 0,
    totalReplies: 0,
    optOuts: 0,
    responseTimes: [],
  };
  byChip.set(chipName, created);
  return created;
}

function recordSameChipLog(c: MutableChip, log: AnalyticsLogInput): void {
  c.contactsReached += 1;
  if (log.sentAt) c.mainSent += 1;
  if (log.hookSentAt) c.hookSent += 1;
  if (isDeliveredStatus(log)) c.delivered += 1;
  if (isReadStatus(log)) c.read += 1;
  if (log.status === 'FAILED') c.failed += 1;
  if (log.hookRepliedAt) c.hookReplies += 1;
  if (log.repliedAt) c.mainReplies += 1;
  if (log.hookRepliedAt || log.repliedAt) c.totalReplies += 1;
  if (log.contactOptOut) c.optOuts += 1;
  const sec =
    computeResponseSeconds(log.hookSentAt, log.hookRepliedAt) ??
    computeResponseSeconds(log.sentAt, log.repliedAt);
  if (sec !== null) c.responseTimes.push(sec);
}

function recordSplitChipLog(
  hookChipObj: MutableChip,
  mainChipObj: MutableChip,
  log: AnalyticsLogInput
): void {
  hookChipObj.contactsReached += 1;
  if (log.hookSentAt) hookChipObj.hookSent += 1;
  if (log.hookRepliedAt) {
    hookChipObj.hookReplies += 1;
    hookChipObj.totalReplies += 1;
    const hSec = computeResponseSeconds(log.hookSentAt, log.hookRepliedAt);
    if (hSec !== null) hookChipObj.responseTimes.push(hSec);
  }

  mainChipObj.contactsReached += 1;
  if (log.sentAt) mainChipObj.mainSent += 1;
  if (isDeliveredStatus(log)) mainChipObj.delivered += 1;
  if (isReadStatus(log)) mainChipObj.read += 1;
  if (log.status === 'FAILED') mainChipObj.failed += 1;
  if (log.repliedAt) {
    mainChipObj.mainReplies += 1;
    mainChipObj.totalReplies += 1;
    const mSec = computeResponseSeconds(log.sentAt, log.repliedAt);
    if (mSec !== null) mainChipObj.responseTimes.push(mSec);
  }
  if (log.contactOptOut) mainChipObj.optOuts += 1;
}

function accumulateMatrixEntry(
  matrixMap: Map<string, MatrixEntry>,
  primaryChip: string,
  log: AnalyticsLogInput
): void {
  if (primaryChip === UNKNOWN_CHIP_LABEL) return;
  const mKey = `${primaryChip}::${log.templateId}`;
  let entry = matrixMap.get(mKey);
  if (!entry) {
    entry = {
      chipName: primaryChip,
      templateId: log.templateId,
      templateName: log.templateName || 'Template sem nome',
      contactsReached: 0,
      mainSent: 0,
      hookSent: 0,
      read: 0,
      totalReplies: 0,
    };
    matrixMap.set(mKey, entry);
  }
  entry.contactsReached += 1;
  if (log.sentAt) entry.mainSent += 1;
  if (log.hookSentAt) entry.hookSent += 1;
  if (isReadStatus(log)) entry.read += 1;
  if (log.hookRepliedAt || log.repliedAt) entry.totalReplies += 1;
}

function toChipAnalyticsItem(
  c: MutableChip,
  meta: AnalyticsChipMeta | undefined
): ChipAnalyticsItem {
  const totalMessagesSent = c.mainSent + c.hookSent;
  return {
    chipName: c.chipName,
    profileName: meta?.profileName ?? null,
    phone: meta?.phone ?? null,
    status: meta?.status ?? (c.isLegacyUnknown ? 'LEGACY' : 'DISCONNECTED'),
    healthScore: meta?.healthScore ?? 0,
    warmupStage: meta?.warmupStage ?? 'FOUNDATION',
    allowCampaigns: meta?.allowCampaigns ?? false,
    isOfficial: meta?.isOfficial ?? false,
    dailyMsgCount: meta?.dailyMsgCount ?? 0,
    dailyLimitToday: meta?.dailyLimitToday || meta?.maxDailyLimit || 200,
    unrepliedMsgCount: meta?.unrepliedMsgCount ?? 0,
    maxUnrepliedLimit: meta?.maxUnrepliedLimit ?? 20,
    isLegacyUnknown: c.isLegacyUnknown,
    contactsReached: c.contactsReached,
    mainSent: c.mainSent,
    hookSent: c.hookSent,
    totalMessagesSent,
    delivered: c.delivered,
    read: c.read,
    failed: c.failed,
    hookReplies: c.hookReplies,
    mainReplies: c.mainReplies,
    totalReplies: c.totalReplies,
    optOuts: c.optOuts,
    deliveryRate: rate(c.delivered, c.contactsReached),
    readRate: rate(c.read, c.contactsReached),
    failureRate: rate(c.failed, c.mainSent + c.failed),
    replyRate: rate(c.totalReplies, c.contactsReached),
    mainReplyRate: rate(c.mainReplies, c.mainSent),
    hookReplyRate: rate(c.hookReplies, c.hookSent),
    optOutRate: rate(c.optOuts, c.contactsReached),
    avgResponseSec: average(c.responseTimes),
  };
}

export function buildChipAnalytics(
  logs: AnalyticsLogInput[],
  chipsMeta: Map<string, AnalyticsChipMeta>
): {
  chips: ChipAnalyticsItem[];
  chipTemplateMatrix: ChipTemplateCrossItem[];
} {
  const byChip = new Map<string, MutableChip>();
  for (const meta of chipsMeta.values()) ensureMutableChip(byChip, meta.name);
  const matrixMap = new Map<string, MatrixEntry>();

  for (const log of logs) {
    const primaryChip =
      log.instanceName || log.hookInstanceName || UNKNOWN_CHIP_LABEL;
    const hookChip =
      log.hookInstanceName || log.instanceName || UNKNOWN_CHIP_LABEL;

    if (log.status === 'FAILED' && !log.sentAt && !log.hookSentAt) {
      ensureMutableChip(byChip, primaryChip).failed += 1;
      continue;
    }
    if (!isContactReached(log)) continue;

    if (primaryChip === hookChip) {
      recordSameChipLog(ensureMutableChip(byChip, primaryChip), log);
    } else {
      recordSplitChipLog(
        ensureMutableChip(byChip, hookChip),
        ensureMutableChip(byChip, primaryChip),
        log
      );
    }
    accumulateMatrixEntry(matrixMap, primaryChip, log);
  }

  const chips = Array.from(byChip.values())
    .map((c) => toChipAnalyticsItem(c, chipsMeta.get(c.chipName)))
    .sort((a, b) => {
      if (a.isLegacyUnknown !== b.isLegacyUnknown) {
        return a.isLegacyUnknown ? 1 : -1;
      }
      return (
        b.replyRate - a.replyRate ||
        b.totalReplies - a.totalReplies ||
        b.totalMessagesSent - a.totalMessagesSent
      );
    });

  const chipTemplateMatrix = Array.from(matrixMap.values())
    .map((m) => ({
      ...m,
      chipDisplayName: chipsMeta.get(m.chipName)?.profileName || m.chipName,
      replyRate: rate(m.totalReplies, m.contactsReached),
    }))
    .sort(
      (a, b) =>
        b.replyRate - a.replyRate ||
        b.totalReplies - a.totalReplies ||
        b.contactsReached - a.contactsReached
    );

  return { chips, chipTemplateMatrix };
}

export function buildHourlyPerformance(
  logs: AnalyticsLogInput[]
): HourlyPerformancePoint[] {
  const buckets = Array.from({ length: 24 }, () => ({
    sent: 0,
    hookSent: 0,
    replies: 0,
  }));

  for (const log of logs) {
    const eventTime = log.hookSentAt ?? log.sentAt;
    if (!eventTime) continue;
    const hour = getBrtHour(eventTime);
    if (log.sentAt) buckets[hour].sent += 1;
    if (log.hookSentAt) buckets[hour].hookSent += 1;
    if (log.repliedAt || log.hookRepliedAt) buckets[hour].replies += 1;
  }

  return buckets.map((b, hour) => {
    const reached = b.sent + b.hookSent > 0 ? Math.max(b.sent, b.hookSent) : 0;
    return {
      hour,
      label: `${String(hour).padStart(2, '0')}h`,
      sent: b.sent,
      hookSent: b.hookSent,
      replies: b.replies,
      replyRate: rate(b.replies, reached),
    };
  });
}

function pickPodiumChampions(
  templates: TemplateAnalyticsItem[],
  chips: ChipAnalyticsItem[],
  hookVariants: HookVariantStatItem[]
) {
  const bestTemplate =
    templates.find((t) => t.contactsReached >= 5 && t.totalReplies > 0) ||
    templates.find((t) => t.totalReplies > 0) ||
    null;
  const validChips = chips.filter((c) => !c.isLegacyUnknown);
  const bestChip =
    validChips.find((c) => c.contactsReached >= 5 && c.totalReplies > 0) ||
    validChips.find((c) => c.totalReplies > 0) ||
    null;
  const validHooks = hookVariants.filter((h) => h.role !== 'LEGACY');
  const bestHook =
    validHooks.find((h) => h.sent >= 5 && h.hookReplies > 0) ||
    validHooks.find((h) => h.hookReplies > 0) ||
    null;

  return {
    bestTemplate: bestTemplate
      ? {
          id: bestTemplate.templateId,
          name: bestTemplate.templateName,
          replyRate: bestTemplate.totalReplyRate,
          replies: bestTemplate.totalReplies,
          contactsReached: bestTemplate.contactsReached,
        }
      : null,
    bestChip: bestChip
      ? {
          name: bestChip.chipName,
          displayName: bestChip.profileName || bestChip.chipName,
          replyRate: bestChip.replyRate,
          replies: bestChip.totalReplies,
          contactsReached: bestChip.contactsReached,
        }
      : null,
    bestHook: bestHook
      ? {
          hookText: bestHook.hookText,
          templateName: bestHook.templateName,
          role: bestHook.role,
          replyRate: bestHook.hookReplyRate,
          replies: bestHook.hookReplies,
          sent: bestHook.sent,
        }
      : null,
  };
}

export function computeOverview(
  logs: AnalyticsLogInput[],
  templates: TemplateAnalyticsItem[],
  chips: ChipAnalyticsItem[],
  hookVariants: HookVariantStatItem[]
): AnalyticsOverview {
  const counts = {
    contactsReached: 0,
    mainSent: 0,
    hookSent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
    hookReplies: 0,
    mainReplies: 0,
    totalReplies: 0,
    fullFunnelReplies: 0,
    optOuts: 0,
    identifiedMain: 0,
    identifiedHook: 0,
  };
  const responseTimes: number[] = [];

  for (const log of logs) {
    const reached = isContactReached(log);
    if (reached) counts.contactsReached += 1;
    if (log.sentAt) {
      counts.mainSent += 1;
      if (log.instanceName) counts.identifiedMain += 1;
    }
    if (log.hookSentAt) {
      counts.hookSent += 1;
      if (log.hookInstanceName) counts.identifiedHook += 1;
    }
    if (isDeliveredStatus(log)) counts.delivered += 1;
    if (isReadStatus(log)) counts.read += 1;
    if (log.status === 'FAILED') counts.failed += 1;
    if (log.hookRepliedAt) counts.hookReplies += 1;
    if (log.repliedAt) counts.mainReplies += 1;
    if (log.hookRepliedAt || log.repliedAt) counts.totalReplies += 1;
    if (log.hookRepliedAt && log.repliedAt) counts.fullFunnelReplies += 1;
    if (reached && log.contactOptOut) counts.optOuts += 1;

    const firstReplySec =
      computeResponseSeconds(log.hookSentAt, log.hookRepliedAt) ??
      computeResponseSeconds(log.sentAt, log.repliedAt);
    if (firstReplySec !== null) responseTimes.push(firstReplySec);
  }

  return {
    totalLogs: logs.length,
    contactsReached: counts.contactsReached,
    totalMessagesSent: counts.mainSent + counts.hookSent,
    mainSent: counts.mainSent,
    hookSent: counts.hookSent,
    delivered: counts.delivered,
    read: counts.read,
    failed: counts.failed,
    hookReplies: counts.hookReplies,
    mainReplies: counts.mainReplies,
    totalReplies: counts.totalReplies,
    fullFunnelReplies: counts.fullFunnelReplies,
    optOuts: counts.optOuts,
    deliveryRate: rate(counts.delivered, counts.contactsReached),
    readRate: rate(counts.read, counts.contactsReached),
    failureRate: rate(counts.failed, counts.mainSent + counts.failed),
    replyRate: rate(counts.totalReplies, counts.contactsReached),
    mainReplyRate: rate(counts.mainReplies, counts.mainSent),
    hookReplyRate: rate(counts.hookReplies, counts.hookSent),
    optOutRate: rate(counts.optOuts, counts.contactsReached),
    avgResponseSec: average(responseTimes),
    medianResponseSec: median(responseTimes),
    chipAttributionCoverage: {
      identifiedMain: counts.identifiedMain,
      totalMain: counts.mainSent,
      identifiedHook: counts.identifiedHook,
      totalHook: counts.hookSent,
    },
    ...pickPodiumChampions(templates, chips, hookVariants),
  };
}
