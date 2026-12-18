import type { InboundMessageRow } from '../variant-replies';
import { LEGACY_VARIANT_LABEL } from '../variant-stats';
import {
  MAX_REPLY_PREVIEWS,
  average,
  computeResponseSeconds,
  isContactReached,
  isDeliveredStatus,
  isReadStatus,
  matchInboundReplyText,
  median,
  rate,
  resolveCanonicalHook,
} from './helpers';
import type {
  AnalyticsLogInput,
  AnalyticsTemplateMeta,
  HookVariantStatItem,
  HookVsDirectStats,
  SaudacaoSummary,
  TemplateAnalyticsItem,
  VariantStatWithReplies,
} from './types';

interface MutableVariant {
  stat: VariantStatWithReplies;
  responseTimes: number[];
}

interface MutableTemplate {
  templateId: string;
  templateName: string;
  enableHook: boolean;
  hookMode: string;
  campaignIds: Set<string>;
  contactsReached: number;
  mainSent: number;
  hookSent: number;
  delivered: number;
  read: number;
  failed: number;
  hookReplies: number;
  mainReplies: number;
  totalReplies: number;
  fullFunnelReplies: number;
  optOuts: number;
  responseTimes: number[];
  variants: Map<string, MutableVariant>;
}

function getOrCreateTemplate(
  byTemplate: Map<string, MutableTemplate>,
  log: AnalyticsLogInput,
  meta: AnalyticsTemplateMeta | undefined
): MutableTemplate {
  const existing = byTemplate.get(log.templateId);
  if (existing) return existing;
  const created: MutableTemplate = {
    templateId: log.templateId,
    templateName: meta?.name || log.templateName || 'Template sem nome',
    enableHook: meta?.enableHook ?? false,
    hookMode: meta?.hookMode || 'ON_REPLY',
    campaignIds: new Set(),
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
    responseTimes: [],
    variants: new Map(),
  };
  byTemplate.set(log.templateId, created);
  return created;
}

function accumulateTemplateVariant(
  item: MutableTemplate,
  log: AnalyticsLogInput,
  inboundMessages: InboundMessageRow[]
): void {
  if (!log.sentAt) return;
  item.mainSent += 1;
  const varKey = log.variantText || LEGACY_VARIANT_LABEL;
  let vEntry = item.variants.get(varKey);
  if (!vEntry) {
    vEntry = {
      stat: {
        variantText: varKey,
        legacy: !log.variantText,
        sent: 0,
        delivered: 0,
        read: 0,
        replies: 0,
        replyRate: 0,
        readRate: 0,
        replyDetails: [],
        avgResponseSec: null,
      },
      responseTimes: [],
    };
    item.variants.set(varKey, vEntry);
  }
  vEntry.stat.sent += 1;
  if (isDeliveredStatus(log)) vEntry.stat.delivered += 1;
  if (isReadStatus(log)) vEntry.stat.read += 1;
  if (!log.repliedAt) return;

  vEntry.stat.replies += 1;
  const sec = computeResponseSeconds(log.sentAt, log.repliedAt);
  if (sec !== null) vEntry.responseTimes.push(sec);
  vEntry.stat.replyDetails.push({
    contactName: log.contactName,
    phone: log.contactPhone,
    repliedAt: new Date(log.repliedAt).toISOString(),
    text: matchInboundReplyText(
      log.contactPhone,
      log.sentAt,
      log.repliedAt,
      inboundMessages
    ),
    chipName: log.instanceName || log.hookInstanceName,
  });
}

function accumulateTemplateRow(
  item: MutableTemplate,
  log: AnalyticsLogInput,
  inboundMessages: InboundMessageRow[]
): void {
  item.campaignIds.add(log.campaignId);
  const reached = isContactReached(log);
  if (reached) item.contactsReached += 1;
  if (log.hookSentAt) item.hookSent += 1;
  if (isDeliveredStatus(log)) item.delivered += 1;
  if (isReadStatus(log)) item.read += 1;
  if (log.status === 'FAILED') item.failed += 1;
  if (log.hookRepliedAt) item.hookReplies += 1;
  if (log.repliedAt) item.mainReplies += 1;
  if (log.hookRepliedAt || log.repliedAt) item.totalReplies += 1;
  if (log.hookRepliedAt && log.repliedAt) item.fullFunnelReplies += 1;
  if (reached && log.contactOptOut) item.optOuts += 1;

  const respSec =
    computeResponseSeconds(log.sentAt, log.repliedAt) ??
    computeResponseSeconds(log.hookSentAt, log.hookRepliedAt);
  if (respSec !== null) item.responseTimes.push(respSec);

  accumulateTemplateVariant(item, log, inboundMessages);
}

function finalizeTemplateItem(t: MutableTemplate): TemplateAnalyticsItem {
  const variants = Array.from(t.variants.values()).map((v) => {
    v.stat.replyRate = rate(v.stat.replies, v.stat.sent);
    v.stat.readRate = rate(v.stat.read, v.stat.sent);
    v.stat.avgResponseSec = average(v.responseTimes);
    v.stat.replyDetails.sort((a, b) => b.repliedAt.localeCompare(a.repliedAt));
    v.stat.replyDetails = v.stat.replyDetails.slice(0, MAX_REPLY_PREVIEWS);
    return v.stat;
  });
  variants.sort((a, b) => b.replyRate - a.replyRate || b.sent - a.sent);

  return {
    templateId: t.templateId,
    templateName: t.templateName,
    enableHook: t.enableHook,
    hookMode: t.hookMode,
    campaignsCount: t.campaignIds.size,
    contactsReached: t.contactsReached,
    mainSent: t.mainSent,
    hookSent: t.hookSent,
    delivered: t.delivered,
    read: t.read,
    failed: t.failed,
    hookReplies: t.hookReplies,
    mainReplies: t.mainReplies,
    totalReplies: t.totalReplies,
    fullFunnelReplies: t.fullFunnelReplies,
    optOuts: t.optOuts,
    deliveryRate: rate(t.delivered, t.contactsReached),
    readRate: rate(t.read, t.contactsReached),
    hookReplyRate: rate(t.hookReplies, t.hookSent),
    mainReplyRate: rate(t.mainReplies, t.mainSent),
    totalReplyRate: rate(t.totalReplies, t.contactsReached),
    optOutRate: rate(t.optOuts, t.contactsReached),
    avgResponseSec: average(t.responseTimes),
    variants,
  };
}

export function buildTemplateAnalytics(
  logs: AnalyticsLogInput[],
  templatesMeta: Map<string, AnalyticsTemplateMeta>,
  inboundMessages: InboundMessageRow[]
): TemplateAnalyticsItem[] {
  const byTemplate = new Map<string, MutableTemplate>();
  for (const log of logs) {
    const item = getOrCreateTemplate(
      byTemplate,
      log,
      templatesMeta.get(log.templateId)
    );
    accumulateTemplateRow(item, log, inboundMessages);
  }
  return Array.from(byTemplate.values())
    .map(finalizeTemplateItem)
    .sort(
      (a, b) =>
        b.totalReplyRate - a.totalReplyRate ||
        b.totalReplies - a.totalReplies ||
        b.contactsReached - a.contactsReached
    );
}

interface SaudacaoAccumulator {
  byHook: Map<string, { item: HookVariantStatItem; responseTimes: number[] }>;
  hookResponseTimes: number[];
  withHook: {
    totalHooksSent: number;
    hookDelivered: number;
    hookRead: number;
    hookReplies: number;
    mainSentAfterHook: number;
    mainRepliesAfterHook: number;
    hookAnyReplies: number;
    hookOptOuts: number;
    baseSent: number;
    baseReplies: number;
    variantsSent: number;
    variantsReplies: number;
  };
  direct: {
    reached: number;
    mainSent: number;
    delivered: number;
    read: number;
    failed: number;
    replies: number;
    optOuts: number;
  };
}

function createSaudacaoAccumulator(): SaudacaoAccumulator {
  return {
    byHook: new Map(),
    hookResponseTimes: [],
    withHook: {
      totalHooksSent: 0,
      hookDelivered: 0,
      hookRead: 0,
      hookReplies: 0,
      mainSentAfterHook: 0,
      mainRepliesAfterHook: 0,
      hookAnyReplies: 0,
      hookOptOuts: 0,
      baseSent: 0,
      baseReplies: 0,
      variantsSent: 0,
      variantsReplies: 0,
    },
    direct: {
      reached: 0,
      mainSent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
      replies: 0,
      optOuts: 0,
    },
  };
}

function accumulateHookLog(
  acc: SaudacaoAccumulator,
  log: AnalyticsLogInput,
  template: AnalyticsTemplateMeta | undefined,
  inboundMessages: InboundMessageRow[]
): void {
  const w = acc.withHook;
  w.totalHooksSent += 1;
  if (isDeliveredStatus(log)) w.hookDelivered += 1;
  if (isReadStatus(log)) w.hookRead += 1;
  if (log.hookRepliedAt) w.hookReplies += 1;
  if (log.sentAt) w.mainSentAfterHook += 1;
  if (log.repliedAt) w.mainRepliesAfterHook += 1;
  if (log.hookRepliedAt || log.repliedAt) w.hookAnyReplies += 1;
  if (log.contactOptOut) w.hookOptOuts += 1;

  const hRespSec = computeResponseSeconds(log.hookSentAt, log.hookRepliedAt);
  if (hRespSec !== null) acc.hookResponseTimes.push(hRespSec);

  const resolved = resolveCanonicalHook(
    log.hookVariantText,
    log.hookVariantIndex,
    template
  );
  if (resolved.role === 'BASE') {
    w.baseSent += 1;
    if (log.hookRepliedAt) w.baseReplies += 1;
  } else if (resolved.role === 'VARIANT') {
    w.variantsSent += 1;
    if (log.hookRepliedAt) w.variantsReplies += 1;
  }

  const key = `${log.templateId}::${resolved.role}::${resolved.hookText}`;
  let entry = acc.byHook.get(key);
  if (!entry) {
    entry = {
      item: {
        key,
        templateId: log.templateId,
        templateName: template?.name || log.templateName || 'Template sem nome',
        hookText: resolved.hookText,
        role: resolved.role,
        optionLabel: resolved.optionLabel,
        sent: 0,
        delivered: 0,
        read: 0,
        hookReplies: 0,
        hookReplyRate: 0,
        readRate: 0,
        advancedToMain: 0,
        mainRepliesAfterHook: 0,
        fullFunnelRate: 0,
        optOuts: 0,
        optOutRate: 0,
        avgResponseSec: null,
        replyDetails: [],
      },
      responseTimes: [],
    };
    acc.byHook.set(key, entry);
  }

  entry.item.sent += 1;
  if (isDeliveredStatus(log)) entry.item.delivered += 1;
  if (isReadStatus(log)) entry.item.read += 1;
  if (log.sentAt) entry.item.advancedToMain += 1;
  if (log.repliedAt) entry.item.mainRepliesAfterHook += 1;
  if (log.contactOptOut) entry.item.optOuts += 1;
  if (!log.hookRepliedAt) return;

  entry.item.hookReplies += 1;
  if (hRespSec !== null) entry.responseTimes.push(hRespSec);
  entry.item.replyDetails.push({
    contactName: log.contactName,
    phone: log.contactPhone,
    repliedAt: new Date(log.hookRepliedAt).toISOString(),
    text: matchInboundReplyText(
      log.contactPhone,
      log.hookSentAt,
      log.hookRepliedAt,
      inboundMessages
    ),
    chipName: log.hookInstanceName || log.instanceName,
  });
}

function accumulateDirectLog(
  d: SaudacaoAccumulator['direct'],
  log: AnalyticsLogInput
): void {
  if (log.sentAt) {
    d.reached += 1;
    d.mainSent += 1;
    if (log.contactOptOut) d.optOuts += 1;
  }
  if (isDeliveredStatus(log)) d.delivered += 1;
  if (isReadStatus(log)) d.read += 1;
  if (log.status === 'FAILED') d.failed += 1;
  if (log.repliedAt) d.replies += 1;
}

export function buildSaudacaoAnalytics(
  logs: AnalyticsLogInput[],
  templatesMeta: Map<string, AnalyticsTemplateMeta>,
  inboundMessages: InboundMessageRow[]
): {
  saudacaoSummary: SaudacaoSummary;
  hookVariants: HookVariantStatItem[];
  hookVsDirect: HookVsDirectStats;
} {
  const acc = createSaudacaoAccumulator();
  for (const log of logs) {
    if (log.hookSentAt) {
      accumulateHookLog(
        acc,
        log,
        templatesMeta.get(log.templateId),
        inboundMessages
      );
    } else if (log.sentAt || log.status === 'FAILED') {
      accumulateDirectLog(acc.direct, log);
    }
  }

  const hookVariants = Array.from(acc.byHook.values())
    .map(({ item, responseTimes }) => ({
      ...item,
      hookReplyRate: rate(item.hookReplies, item.sent),
      readRate: rate(item.read, item.sent),
      fullFunnelRate: rate(item.mainRepliesAfterHook, item.sent),
      optOutRate: rate(item.optOuts, item.sent),
      avgResponseSec: average(responseTimes),
      replyDetails: item.replyDetails
        .sort((a, b) => b.repliedAt.localeCompare(a.repliedAt))
        .slice(0, MAX_REPLY_PREVIEWS),
    }))
    .sort(
      (a, b) =>
        b.hookReplyRate - a.hookReplyRate ||
        b.hookReplies - a.hookReplies ||
        b.sent - a.sent
    );

  const w = acc.withHook;
  const d = acc.direct;
  return {
    saudacaoSummary: {
      totalHooksSent: w.totalHooksSent,
      hookDelivered: w.hookDelivered,
      hookRead: w.hookRead,
      hookReplies: w.hookReplies,
      hookReplyRate: rate(w.hookReplies, w.totalHooksSent),
      mainSentAfterHook: w.mainSentAfterHook,
      mainRepliesAfterHook: w.mainRepliesAfterHook,
      mainAfterHookReplyRate: rate(w.mainRepliesAfterHook, w.mainSentAfterHook),
      fullFunnelConversionRate: rate(w.mainRepliesAfterHook, w.totalHooksSent),
      avgHookResponseSec: average(acc.hookResponseTimes),
      medianHookResponseSec: median(acc.hookResponseTimes),
      baseStats: {
        sent: w.baseSent,
        replies: w.baseReplies,
        replyRate: rate(w.baseReplies, w.baseSent),
      },
      variantsStats: {
        sent: w.variantsSent,
        replies: w.variantsReplies,
        replyRate: rate(w.variantsReplies, w.variantsSent),
      },
    },
    hookVariants,
    hookVsDirect: {
      withHook: {
        contactsReached: w.totalHooksSent,
        hookSent: w.totalHooksSent,
        hookReplies: w.hookReplies,
        hookReplyRate: rate(w.hookReplies, w.totalHooksSent),
        mainSent: w.mainSentAfterHook,
        delivered: w.hookDelivered,
        read: w.hookRead,
        mainReplies: w.mainRepliesAfterHook,
        anyReplies: w.hookAnyReplies,
        deliveryRate: rate(w.hookDelivered, w.totalHooksSent),
        readRate: rate(w.hookRead, w.totalHooksSent),
        mainReplyRate: rate(w.mainRepliesAfterHook, w.mainSentAfterHook),
        anyReplyRate: rate(w.hookAnyReplies, w.totalHooksSent),
        optOutRate: rate(w.hookOptOuts, w.totalHooksSent),
      },
      direct: {
        contactsReached: d.reached,
        mainSent: d.mainSent,
        delivered: d.delivered,
        read: d.read,
        failed: d.failed,
        mainReplies: d.replies,
        deliveryRate: rate(d.delivered, d.mainSent),
        readRate: rate(d.read, d.mainSent),
        mainReplyRate: rate(d.replies, d.mainSent),
        optOutRate: rate(d.optOuts, d.reached),
      },
    },
  };
}
