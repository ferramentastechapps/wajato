import type { ConversionMetricsSummary } from '../conversion-metrics';
import type { VariantStat } from '../variant-stats';

export const UNKNOWN_CHIP_LABEL = 'Não identificado (legado)';
export const LEGACY_HOOK_LABEL = '(saudação anterior à medição)';

export type HookRole = 'BASE' | 'VARIANT' | 'CUSTOM' | 'LEGACY';

export interface AnalyticsTemplateMeta {
  id: string;
  name: string;
  body: string;
  imageUrl: string | null;
  enableHook: boolean;
  hookMessage: string | null;
  hookVariants: string[];
  hookMode: string;
  hookDelay: number;
  bodyVariants: string[];
}

export interface AnalyticsChipMeta {
  name: string;
  profileName: string | null;
  phone: string | null;
  status: string;
  healthScore: number;
  warmupStage: string;
  allowCampaigns: boolean;
  isOfficial: boolean;
  dailyMsgCount: number;
  dailyLimitToday: number;
  maxDailyLimit: number;
  unrepliedMsgCount: number;
  maxUnrepliedLimit: number;
}

export interface AnalyticsLogInput {
  id: string;
  campaignId: string;
  campaignName: string;
  templateId: string;
  templateName: string;
  status: string;
  hookStatus: string | null;
  hookSentAt: Date | string | null;
  hookRepliedAt: Date | string | null;
  sentAt: Date | string | null;
  deliveredAt: Date | string | null;
  readAt: Date | string | null;
  repliedAt: Date | string | null;
  variantIndex: number | null;
  variantText: string | null;
  instanceName: string | null;
  hookInstanceName: string | null;
  hookVariantIndex: number | null;
  hookVariantText: string | null;
  contactName: string | null;
  contactPhone: string;
  contactOptOut: boolean;
}

export interface ReplyPreviewItem {
  contactName: string | null;
  phone: string;
  repliedAt: string;
  text: string | null;
  chipName: string | null;
}

export interface VariantStatWithReplies extends VariantStat {
  replyDetails: ReplyPreviewItem[];
  avgResponseSec: number | null;
}

export interface TemplateAnalyticsItem {
  templateId: string;
  templateName: string;
  enableHook: boolean;
  hookMode: string;
  campaignsCount: number;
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
  deliveryRate: number;
  readRate: number;
  hookReplyRate: number;
  mainReplyRate: number;
  totalReplyRate: number;
  optOutRate: number;
  avgResponseSec: number | null;
  variants: VariantStatWithReplies[];
}

export interface HookVariantStatItem {
  key: string;
  templateId: string;
  templateName: string;
  hookText: string;
  role: HookRole;
  optionLabel: string;
  sent: number;
  delivered: number;
  read: number;
  hookReplies: number;
  hookReplyRate: number;
  readRate: number;
  advancedToMain: number;
  mainRepliesAfterHook: number;
  fullFunnelRate: number;
  optOuts: number;
  optOutRate: number;
  avgResponseSec: number | null;
  replyDetails: ReplyPreviewItem[];
}

export interface HookVsDirectStats {
  withHook: {
    contactsReached: number;
    hookSent: number;
    hookReplies: number;
    hookReplyRate: number;
    mainSent: number;
    delivered: number;
    read: number;
    mainReplies: number;
    anyReplies: number;
    deliveryRate: number;
    readRate: number;
    mainReplyRate: number;
    anyReplyRate: number;
    optOutRate: number;
  };
  direct: {
    contactsReached: number;
    mainSent: number;
    delivered: number;
    read: number;
    failed: number;
    mainReplies: number;
    deliveryRate: number;
    readRate: number;
    mainReplyRate: number;
    optOutRate: number;
  };
}

export interface SaudacaoSummary {
  totalHooksSent: number;
  hookDelivered: number;
  hookRead: number;
  hookReplies: number;
  hookReplyRate: number;
  mainSentAfterHook: number;
  mainRepliesAfterHook: number;
  mainAfterHookReplyRate: number;
  fullFunnelConversionRate: number;
  avgHookResponseSec: number | null;
  medianHookResponseSec: number | null;
  baseStats: { sent: number; replies: number; replyRate: number };
  variantsStats: { sent: number; replies: number; replyRate: number };
}

export interface ChipAnalyticsItem {
  chipName: string;
  profileName: string | null;
  phone: string | null;
  status: string;
  healthScore: number;
  warmupStage: string;
  allowCampaigns: boolean;
  isOfficial: boolean;
  dailyMsgCount: number;
  dailyLimitToday: number;
  unrepliedMsgCount: number;
  maxUnrepliedLimit: number;
  isLegacyUnknown: boolean;
  contactsReached: number;
  mainSent: number;
  hookSent: number;
  totalMessagesSent: number;
  delivered: number;
  read: number;
  failed: number;
  hookReplies: number;
  mainReplies: number;
  totalReplies: number;
  optOuts: number;
  deliveryRate: number;
  readRate: number;
  failureRate: number;
  replyRate: number;
  mainReplyRate: number;
  hookReplyRate: number;
  optOutRate: number;
  avgResponseSec: number | null;
}

export interface ChipTemplateCrossItem {
  chipName: string;
  chipDisplayName: string;
  templateId: string;
  templateName: string;
  contactsReached: number;
  mainSent: number;
  hookSent: number;
  read: number;
  totalReplies: number;
  replyRate: number;
}

export interface HourlyPerformancePoint {
  hour: number;
  label: string;
  sent: number;
  hookSent: number;
  replies: number;
  replyRate: number;
}

export interface AnalyticsOverview {
  totalLogs: number;
  contactsReached: number;
  totalMessagesSent: number;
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
  deliveryRate: number;
  readRate: number;
  failureRate: number;
  replyRate: number;
  mainReplyRate: number;
  hookReplyRate: number;
  optOutRate: number;
  avgResponseSec: number | null;
  medianResponseSec: number | null;
  chipAttributionCoverage: {
    identifiedMain: number;
    totalMain: number;
    identifiedHook: number;
    totalHook: number;
  };
  bestTemplate: {
    id: string;
    name: string;
    replyRate: number;
    replies: number;
    contactsReached: number;
  } | null;
  bestChip: {
    name: string;
    displayName: string;
    replyRate: number;
    replies: number;
    contactsReached: number;
  } | null;
  bestHook: {
    hookText: string;
    templateName: string;
    role: HookRole;
    replyRate: number;
    replies: number;
    sent: number;
  } | null;
}

export interface CompleteAnalyticsResult {
  overview: AnalyticsOverview;
  conversion?: ConversionMetricsSummary;
  templates: TemplateAnalyticsItem[];
  saudacaoSummary: SaudacaoSummary;
  hookVariants: HookVariantStatItem[];
  hookVsDirect: HookVsDirectStats;
  chips: ChipAnalyticsItem[];
  chipTemplateMatrix: ChipTemplateCrossItem[];
  hourlyPerformance: HourlyPerformancePoint[];
}
