import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getInstanceDailyCount } from '@/lib/warmup-rate-limiter';
import {
  computeCompleteAnalytics,
  type AnalyticsChipMeta,
  type AnalyticsLogInput,
  type AnalyticsTemplateMeta,
} from '@/lib/analytics';
import {
  buildPeriodSinceDate,
  type AnalyticsPeriod,
} from '@/lib/analytics/periods';
import { fetchConversionMetrics } from '@/lib/repositories/conversion-metrics-repository';
import {
  REPLY_AFTER_TOLERANCE_SEC,
  REPLY_SENT_TOLERANCE_SEC,
  type InboundMessageRow,
} from '@/lib/variant-replies';

export interface AnalyticsQueryFilters {
  days?: AnalyticsPeriod;
  campaignId?: string | null;
  companyId?: string | null;
}

interface RawAnalyticsLogRow {
  id: string;
  campaignId: string;
  campaignName: string;
  templateId: string;
  templateName: string;
  status: string;
  hookStatus: string | null;
  hookSentAt: Date | null;
  hookRepliedAt: Date | null;
  sentAt: Date | null;
  deliveredAt: Date | null;
  readAt: Date | null;
  repliedAt: Date | null;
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

function buildSinceDate(days: AnalyticsQueryFilters['days']): Date | null {
  return buildPeriodSinceDate(days ?? 'all');
}

async function fetchEnrichedAnalyticsLogs(
  filters: AnalyticsQueryFilters
): Promise<AnalyticsLogInput[]> {
  const sinceDate = buildSinceDate(filters.days);
  const conditions: Prisma.Sql[] = [
    Prisma.sql`(ml."sentAt" IS NOT NULL OR ml."hookSentAt" IS NOT NULL OR ml."status" = 'FAILED')`,
  ];

  if (sinceDate) {
    conditions.push(
      Prisma.sql`COALESCE(ml."hookSentAt", ml."sentAt", ml."updatedAt") >= ${sinceDate}`
    );
  }
  if (filters.campaignId) {
    conditions.push(Prisma.sql`ml."campaignId" = ${filters.campaignId}`);
  }
  if (filters.companyId) {
    conditions.push(Prisma.sql`c."companyId" = ${filters.companyId}`);
  }

  const whereClause = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;

  const rows = await prisma.$queryRaw<RawAnalyticsLogRow[]>`
    WITH sent_chat AS (
      SELECT DISTINCT ON ("messageId")
        "messageId",
        "instanceName",
        "body"
      FROM "ChatMessage"
      WHERE "fromMe" = true AND "messageId" IS NOT NULL
      ORDER BY "messageId", "timestamp" DESC
    )
    SELECT
      ml."id",
      ml."campaignId",
      c."name" AS "campaignName",
      c."templateId",
      t."name" AS "templateName",
      ml."status"::text AS "status",
      ml."hookStatus",
      ml."hookSentAt",
      ml."hookRepliedAt",
      ml."sentAt",
      ml."deliveredAt",
      ml."readAt",
      ml."repliedAt",
      ml."variantIndex",
      ml."variantText",
      COALESCE(ml."instanceName", sc_main."instanceName") AS "instanceName",
      COALESCE(ml."hookInstanceName", sc_hook."instanceName") AS "hookInstanceName",
      ml."hookVariantIndex",
      COALESCE(ml."hookVariantText", sc_hook."body") AS "hookVariantText",
      ct."name" AS "contactName",
      ct."phone" AS "contactPhone",
      ct."optOut" AS "contactOptOut"
    FROM "MessageLog" ml
    INNER JOIN "Campaign" c ON c."id" = ml."campaignId"
    INNER JOIN "Template" t ON t."id" = c."templateId"
    INNER JOIN "Contact" ct ON ct."id" = ml."contactId"
    LEFT JOIN sent_chat sc_main ON ml."messageId" IS NOT NULL AND sc_main."messageId" = ml."messageId"
    LEFT JOIN sent_chat sc_hook ON ml."hookMessageId" IS NOT NULL AND sc_hook."messageId" = ml."hookMessageId"
    ${whereClause}
    ORDER BY COALESCE(ml."hookSentAt", ml."sentAt", ml."updatedAt") DESC
  `;

  return rows;
}

function collectRepliedWindow(logs: AnalyticsLogInput[]) {
  let minTs = Infinity;
  let maxTs = -Infinity;
  const phones = new Set<string>();

  const trackPair = (
    phone: string,
    sent: Date | string | null,
    replied: Date | string | null
  ) => {
    if (!sent || !replied) return;
    phones.add(phone);
    minTs = Math.min(minTs, Math.floor(new Date(sent).getTime() / 1000));
    maxTs = Math.max(maxTs, Math.floor(new Date(replied).getTime() / 1000));
  };

  for (const log of logs) {
    trackPair(log.contactPhone, log.sentAt, log.repliedAt);
    trackPair(log.contactPhone, log.hookSentAt, log.hookRepliedAt);
  }
  return { phones, minTs, maxTs };
}

async function fetchInboundMessagesForRepliedLogs(
  logs: AnalyticsLogInput[]
): Promise<InboundMessageRow[]> {
  const { phones, minTs, maxTs } = collectRepliedWindow(logs);
  if (phones.size === 0 || !Number.isFinite(minTs) || !Number.isFinite(maxTs)) {
    return [];
  }

  const tail8List = Array.from(
    new Set(
      Array.from(phones)
        .map((p) => p.replace(/\D/g, '').slice(-8))
        .filter((t) => t.length === 8)
    )
  );
  const startTs = minTs - REPLY_SENT_TOLERANCE_SEC;
  const endTs = maxTs + REPLY_AFTER_TOLERANCE_SEC;

  if (tail8List.length === 0) {
    return prisma.chatMessage.findMany({
      where: {
        fromMe: false,
        timestamp: { gte: startTs, lte: endTs },
        phone: { in: Array.from(phones) },
      },
      select: { phone: true, remoteJid: true, body: true, timestamp: true },
    });
  }

  return prisma.$queryRaw<InboundMessageRow[]>`
    SELECT "phone", "remoteJid", "body", "timestamp"
    FROM "ChatMessage"
    WHERE "fromMe" = false
      AND "timestamp" >= ${startTs}
      AND "timestamp" <= ${endTs}
      AND (
        RIGHT(REGEXP_REPLACE(COALESCE("phone", ''), '\\D', '', 'g'), 8) = ANY(${tail8List})
        OR RIGHT(REGEXP_REPLACE(SPLIT_PART("remoteJid", '@', 1), '\\D', '', 'g'), 8) = ANY(${tail8List})
      )
  `;
}

export async function fetchCompleteAnalytics(
  filters: AnalyticsQueryFilters = {}
) {
  const [logs, rawTemplates, rawChips, campaigns, companies, conversion] =
    await Promise.all([
      fetchEnrichedAnalyticsLogs(filters),
      prisma.template.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          body: true,
          imageUrl: true,
          enableHook: true,
          hookMessage: true,
          hookVariants: true,
          hookMode: true,
          hookDelay: true,
          bodyVariants: true,
        },
      }),
      prisma.whatsAppInstance.findMany({
        orderBy: { name: 'asc' },
        select: {
          name: true,
          profileName: true,
          phone: true,
          status: true,
          healthScore: true,
          warmupStage: true,
          allowCampaigns: true,
          isOfficial: true,
          dailyMsgCount: true,
          dailyLimitToday: true,
          maxDailyLimit: true,
          unrepliedMsgCount: true,
          maxUnrepliedLimit: true,
        },
      }),
      prisma.campaign.findMany({
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, status: true, companyId: true },
      }),
      prisma.company.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      }),
      fetchConversionMetrics({
        period: filters.days ?? 'all',
        campaignId: filters.campaignId ?? null,
        companyId: filters.companyId ?? null,
      }),
    ]);

  const [inboundMessages, chipsMeta] = await Promise.all([
    fetchInboundMessagesForRepliedLogs(logs),
    Promise.all(
      rawChips.map(async (chip): Promise<AnalyticsChipMeta> => {
        const redisDaily = await getInstanceDailyCount(chip.name).catch(
          () => 0
        );
        return {
          ...chip,
          dailyMsgCount: Math.max(chip.dailyMsgCount, redisDaily),
        };
      })
    ),
  ]);

  const templatesMeta: AnalyticsTemplateMeta[] = rawTemplates.map((t) => ({
    ...t,
    hookVariants: t.hookVariants || [],
    bodyVariants: t.bodyVariants || [],
  }));

  const analytics = computeCompleteAnalytics({
    logs,
    templatesMeta,
    chipsMeta,
    inboundMessages,
  });

  return {
    analytics: {
      ...analytics,
      conversion,
    },
    filtersMeta: {
      campaigns,
      companies,
    },
  };
}
