import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  buildPeriodSinceDate,
  type AnalyticsPeriod,
} from '@/lib/analytics/periods';
import {
  computeConversionMetrics,
  type ConversionContactMeta,
  type ConversionDispatchLogRow,
  type ConversionMetricsSummary,
  type ConversionSubscriptionRow,
} from '@/lib/conversion-metrics';
import { inferFunnelRoleFromStageName } from '@/lib/crm-pipeline-rules';

export interface ConversionMetricsFilters {
  period?: AnalyticsPeriod;
  campaignId?: string | null;
  companyId?: string | null;
}

const SUBSCRIPTION_CONVERSION_SELECT = {
  id: true,
  contactId: true,
  phone: true,
  status: true,
  username: true,
  planName: true,
  expiresAt: true,
  trialInstanceName: true,
  warnedAt: true,
  alertSentAt: true,
  expiryNoticeSentAt: true,
  createdAt: true,
  updatedAt: true,
  contact: {
    select: {
      id: true,
      phone: true,
      companyId: true,
      tags: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
      stage: { select: { name: true } },
    },
  },
} as const;

async function loadRawConversionInputs(filters: {
  campaignId: string | null;
  companyId: string | null;
}) {
  const { campaignId, companyId } = filters;
  const msgLogWhere: Prisma.MessageLogWhereInput = {
    OR: [{ sentAt: { not: null } }, { hookSentAt: { not: null } }],
    ...(campaignId ? { campaignId } : {}),
    ...(companyId ? { campaign: { companyId } } : {}),
  };

  const [rawSubscriptions, stages, rawInstances, rawDispatchLogs] =
    await Promise.all([
      prisma.subscription.findMany({ select: SUBSCRIPTION_CONVERSION_SELECT }),
      prisma.crmStage.findMany({ select: { id: true, name: true } }),
      companyId
        ? prisma.whatsAppInstance.findMany({
            select: { name: true, companyId: true },
          })
        : Promise.resolve([]),
      prisma.messageLog.findMany({
        where: msgLogWhere,
        select: {
          contactId: true,
          hookSentAt: true,
          sentAt: true,
          hookRepliedAt: true,
          repliedAt: true,
          updatedAt: true,
          contact: { select: { phone: true } },
        },
      }),
    ]);

  const signedUpStageIds = stages
    .filter((s) => inferFunnelRoleFromStageName(s.name) === 'SIGNED_UP')
    .map((s) => s.id);

  const rawContacts = await prisma.contact.findMany({
    where: {
      ...(companyId ? { companyId } : {}),
      OR: [
        { tags: { hasSome: ['teste-gerado', 'assinante'] } },
        { notes: { contains: 'Login ', mode: 'insensitive' } },
        ...(signedUpStageIds.length > 0
          ? [{ stageId: { in: signedUpStageIds } }]
          : []),
      ],
    },
    select: {
      id: true,
      phone: true,
      companyId: true,
      tags: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
      stage: { select: { name: true } },
    },
  });

  return { rawSubscriptions, rawInstances, rawDispatchLogs, rawContacts };
}

export async function fetchConversionMetrics(
  filters: ConversionMetricsFilters = {}
): Promise<ConversionMetricsSummary> {
  const period = filters.period ?? 'all';
  const sinceDate = buildPeriodSinceDate(period);
  const companyId = filters.companyId || null;
  const campaignId = filters.campaignId || null;

  const { rawSubscriptions, rawInstances, rawDispatchLogs, rawContacts } =
    await loadRawConversionInputs({ campaignId, companyId });

  const instanceCompanyMap = new Map(
    rawInstances.map((i) => [i.name, i.companyId])
  );

  const subscriptions: ConversionSubscriptionRow[] = rawSubscriptions
    .filter((s) => {
      if (!companyId) return true;
      if (s.contact?.companyId) return s.contact.companyId === companyId;
      return Boolean(
        s.trialInstanceName &&
        instanceCompanyMap.get(s.trialInstanceName) === companyId
      );
    })
    .map((s) => ({
      ...s,
      contact: s.contact
        ? { ...s.contact, stageName: s.contact.stage?.name ?? null }
        : null,
    }));

  const contacts: ConversionContactMeta[] = rawContacts.map((c) => ({
    ...c,
    stageName: c.stage?.name ?? null,
  }));

  const dispatchLogs: ConversionDispatchLogRow[] = rawDispatchLogs.map((l) => ({
    contactId: l.contactId,
    contactPhone: l.contact.phone,
    hookSentAt: l.hookSentAt,
    sentAt: l.sentAt,
    hookRepliedAt: l.hookRepliedAt,
    repliedAt: l.repliedAt,
    updatedAt: l.updatedAt,
  }));

  return computeConversionMetrics({
    subscriptions,
    contacts,
    dispatchLogs,
    sinceDate,
    restrictToDispatches: Boolean(campaignId),
  });
}
