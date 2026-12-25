import type { WhatsAppInstance } from '@prisma/client';
import { evolutionApi } from '@/lib/evolution';
import {
  getChipDailyLimitPausedAt,
  getChipHealthEvents,
  getChipUnrepliedPausedAt,
} from '@/lib/chip-protection-telemetry';
import { saveChipDisconnectionAnalysis } from '@/lib/chip-disconnection-analysis';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  getChipCategoryDailyCount,
  getChipLastUsedAt,
  getInstanceDailyCount,
  getInstanceHourlyCount,
} from '@/lib/warmup-rate-limiter';
import {
  buildProtectionSummary,
  computeWarmupProgress,
  isStageUpgrade,
} from './instances-protection';
import { resolveInstanceAlertTimestamps } from './instances-sync-alerts';

export interface EvolutionApiInstanceLike {
  name?: string;
  ownerJid?: string | null;
  connectionStatus?: string | null;
  profilePicUrl?: string | null;
  profileName?: string | null;
  qrcode?: { base64?: string | null } | null;
}

type DbInstanceWithOptionalFlags = WhatsAppInstance & {
  autoWarmup?: boolean | null;
};

function mapConnectionStatus(
  connectionStatus: string | null | undefined,
  hasQrCode = false
): string {
  if (connectionStatus === 'open') return 'CONNECTED';
  if (connectionStatus === 'connecting') return 'INITIALIZING';
  return hasQrCode ? 'INITIALIZING' : 'DISCONNECTED';
}

function extractOwnerPhone(ownerJid: string | null | undefined): string | null {
  return ownerJid ? ownerJid.split(':')[0].split('@')[0] : null;
}

async function registerSingleApiInstance(
  apiInst: EvolutionApiInstanceLike,
  companyId: string | null | undefined
): Promise<void> {
  if (!apiInst.name) return;
  try {
    const exists = await prisma.whatsAppInstance.findUnique({
      where: { name: apiInst.name },
    });
    if (exists) return;

    await prisma.whatsAppInstance.create({
      data: {
        name: apiInst.name,
        phone: extractOwnerPhone(apiInst.ownerJid),
        status: mapConnectionStatus(
          apiInst.connectionStatus,
          Boolean(apiInst.qrcode)
        ),
        profilePicUrl: apiInst.profilePicUrl || null,
        profileName: apiInst.profileName || null,
        qrCode: apiInst.qrcode?.base64 || null,
        companyId: companyId || null,
        healthScore: 100,
      },
    });
  } catch (syncErr: unknown) {
    logger.warn(
      `[Instances Route] Falha ao auto-sincronizar ${apiInst.name}:`,
      {
        error: syncErr instanceof Error ? syncErr.message : undefined,
      }
    );
  }
}

export async function autoRegisterMissingApiInstances(
  apiInstances: EvolutionApiInstanceLike[],
  companyId: string | null | undefined
): Promise<void> {
  if (!Array.isArray(apiInstances) || apiInstances.length === 0) return;

  for (const apiInst of apiInstances) {
    await registerSingleApiInstance(apiInst, companyId);
  }
}

async function persistReconciledFields(
  dbInst: DbInstanceWithOptionalFlags,
  next: {
    status: string;
    phone: string | null;
    profilePicUrl: string | null;
    profileName: string | null;
    qrCode: string | null;
  }
): Promise<void> {
  const changed =
    dbInst.status !== next.status ||
    dbInst.phone !== next.phone ||
    dbInst.profilePicUrl !== next.profilePicUrl ||
    dbInst.profileName !== next.profileName ||
    (next.status === 'CONNECTED' && dbInst.qrCode !== null);

  if (!changed) return;

  await prisma.whatsAppInstance.update({
    where: { id: dbInst.id },
    data: next,
  });
  if (next.status === 'DISCONNECTED' && dbInst.status !== 'DISCONNECTED') {
    await saveChipDisconnectionAnalysis(dbInst.name);
  }
}

const AVATAR_SUCCESS_TTL_MS = 30 * 60 * 1000;
const AVATAR_MISS_TTL_MS = 5 * 60 * 1000;
const avatarCacheTimestamps = new Map<
  string,
  { fetchedAt: number; found: boolean }
>();

export function invalidateInstanceAvatarCache(instanceName?: string): void {
  if (instanceName) {
    avatarCacheTimestamps.delete(instanceName);
    return;
  }
  avatarCacheTimestamps.clear();
}

async function resolveConnectedProfilePicUrl(
  instanceName: string,
  status: string,
  phone: string | null,
  currentPicUrl: string | null
): Promise<string | null> {
  if (status !== 'CONNECTED' || !phone) return currentPicUrl;

  const cached = avatarCacheTimestamps.get(instanceName);
  const now = Date.now();
  if (cached) {
    const ttl = cached.found ? AVATAR_SUCCESS_TTL_MS : AVATAR_MISS_TTL_MS;
    if (now - cached.fetchedAt < ttl && (currentPicUrl || !cached.found)) {
      return currentPicUrl;
    }
  }

  const fetchedUrl = await evolutionApi
    .fetchUserAvatar(instanceName, phone)
    .catch(() => null);
  avatarCacheTimestamps.set(instanceName, {
    fetchedAt: now,
    found: Boolean(fetchedUrl),
  });
  return fetchedUrl || currentPicUrl;
}

async function reconcileInstanceWithApi(
  dbInst: DbInstanceWithOptionalFlags,
  apiInstances: EvolutionApiInstanceLike[]
) {
  const apiInst = Array.isArray(apiInstances)
    ? apiInstances.find((i) => i.name === dbInst.name)
    : undefined;

  if (apiInst) {
    const mappedStatus = mapConnectionStatus(apiInst.connectionStatus);
    const status =
      dbInst.status === 'DISCONNECTED' && mappedStatus === 'INITIALIZING'
        ? 'DISCONNECTED'
        : mappedStatus;
    const phone = apiInst.ownerJid
      ? extractOwnerPhone(apiInst.ownerJid)
      : dbInst.phone;
    const preservedPic = apiInst.profilePicUrl || dbInst.profilePicUrl || null;
    const profilePicUrl = await resolveConnectedProfilePicUrl(
      dbInst.name,
      status,
      phone,
      preservedPic
    );
    const next = {
      status,
      phone,
      profilePicUrl,
      profileName: apiInst.profileName || dbInst.profileName || null,
      qrCode: status === 'CONNECTED' ? null : dbInst.qrCode,
    };
    await persistReconciledFields(dbInst, next);
    return next;
  }

  if (
    Array.isArray(apiInstances) &&
    apiInstances.length > 0 &&
    dbInst.status !== 'DISCONNECTED'
  ) {
    await prisma.whatsAppInstance.update({
      where: { id: dbInst.id },
      data: { status: 'DISCONNECTED', qrCode: null },
    });
    await saveChipDisconnectionAnalysis(dbInst.name);
    return {
      status: 'DISCONNECTED',
      phone: dbInst.phone,
      profilePicUrl: dbInst.profilePicUrl,
      profileName: dbInst.profileName,
      qrCode: dbInst.qrCode,
    };
  }

  return {
    status: dbInst.status,
    phone: dbInst.phone,
    profilePicUrl: dbInst.profilePicUrl,
    profileName: dbInst.profileName,
    qrCode: dbInst.qrCode,
  };
}

export async function syncAndEnrichInstance(
  dbInst: DbInstanceWithOptionalFlags,
  apiInstances: EvolutionApiInstanceLike[]
) {
  const { status, phone, profilePicUrl, profileName, qrCode } =
    await reconcileInstanceWithApi(dbInst, apiInstances);

  const [
    userCampaigns,
    userPools,
    redisDailyCount,
    redisCampaignCount,
    redisWarmupCount,
    redisHourlyCount,
    lastLog,
    lastSentMs,
    unrepliedPausedAt,
    dailyLimitPausedAt,
    healthEvents,
  ] = await Promise.all([
    prisma.warmupCampaign.findMany({
      where: {
        OR: [{ sourceInstance: dbInst.name }, { targetInstance: dbInst.name }],
      },
      orderBy: { currentDay: 'desc' },
    }),
    prisma.warmupPool.findMany({
      where: { instanceNames: { has: dbInst.name } },
      orderBy: { currentDay: 'desc' },
    }),
    getInstanceDailyCount(dbInst.name).catch(() => 0),
    getChipCategoryDailyCount(dbInst.name, 'CAMPAIGN').catch(() => 0),
    getChipCategoryDailyCount(dbInst.name, 'WARMUP').catch(() => 0),
    getInstanceHourlyCount(dbInst.name).catch(() => 0),
    prisma.warmupLog.findFirst({
      where: { fromInstance: dbInst.name },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    }),
    getChipLastUsedAt(dbInst.name).catch(() => 0),
    getChipUnrepliedPausedAt(dbInst.name).catch(() => null),
    getChipDailyLimitPausedAt(dbInst.name).catch(() => null),
    getChipHealthEvents(dbInst.name, 5).catch(() => []),
  ]);

  const warmup = computeWarmupProgress(userCampaigns, userPools, {
    instanceName: dbInst.name,
    dbWarmupStage: dbInst.warmupStage,
  });

  let allowCampaigns = dbInst.allowCampaigns;
  if (isStageUpgrade(dbInst.warmupStage, warmup.warmupStage)) {
    const promotedToMatured = warmup.warmupStage === 'MATURED';
    if (promotedToMatured) allowCampaigns = true;
    await prisma.whatsAppInstance
      .update({
        where: { id: dbInst.id },
        data: {
          warmupStage: warmup.warmupStage,
          ...(promotedToMatured ? { allowCampaigns: true } : {}),
        },
      })
      .catch((err: unknown) => {
        logger.warn('[Instances Sync] Falha ao sincronizar warmupStage:', {
          name: dbInst.name,
          error: err instanceof Error ? err.message : undefined,
        });
      });
  }

  const dailyMsgCount = Math.max(dbInst.dailyMsgCount, redisDailyCount);
  const campaignDailyMsgCount = Math.max(
    dbInst.campaignDailyMsgCount ?? 0,
    redisCampaignCount
  );
  const warmupDailyMsgCount = Math.max(
    dbInst.warmupDailyMsgCount ?? 0,
    redisWarmupCount
  );
  const hourlyMsgCount = redisHourlyCount;
  const warmupLastAt = lastLog?.createdAt
    ? new Date(lastLog.createdAt).getTime()
    : 0;
  const latestActivityMs = Math.max(warmupLastAt, lastSentMs);
  const lastMessageAt =
    latestActivityMs > 0 ? new Date(latestActivityMs) : null;
  const activeCampaign = userCampaigns.find((c) => c.status === 'RUNNING');
  const isInCooldown = Boolean(
    activeCampaign?.restPeriodUntil &&
    new Date(activeCampaign.restPeriodUntil) > new Date()
  );

  const dailyLimitToday = dbInst.dailyLimitToday ?? 200;
  const campaignDailyLimit = dbInst.campaignDailyLimit ?? dailyLimitToday;
  const alertTimestamps = await resolveInstanceAlertTimestamps({
    instanceName: dbInst.name,
    status,
    dailyMsgCount,
    dailyLimitToday,
    campaignDailyMsgCount,
    campaignDailyLimit,
    unrepliedBlockEnabled: dbInst.unrepliedBlockEnabled,
    unrepliedMsgCount: dbInst.unrepliedMsgCount,
    maxUnrepliedLimit: dbInst.maxUnrepliedLimit,
    unrepliedPausedAt,
    dailyLimitPausedAt,
    lastMessageAt,
    updatedAt: dbInst.updatedAt,
    healthEvents,
  });

  const { protectionScore, alerts } = buildProtectionSummary({
    proxy: dbInst.proxy,
    healthScore: dbInst.healthScore,
    unrepliedBlockEnabled: dbInst.unrepliedBlockEnabled,
    unrepliedMsgCount: dbInst.unrepliedMsgCount,
    maxUnrepliedLimit: dbInst.maxUnrepliedLimit,
    status,
    dailyMsgCount,
    dailyLimitToday,
    campaignDailyMsgCount,
    campaignDailyLimit,
    hourlyMsgCount,
    warmup,
    unrepliedPausedAt: alertTimestamps.resolvedUnrepliedPausedAt,
    dailyLimitPausedAt: alertTimestamps.resolvedDailyPausedAt,
    lastActivityAt: alertTimestamps.lastActivityAt,
    lastHealthEventAt: alertTimestamps.lastHealthEventAt,
  });

  return {
    id: dbInst.id,
    name: dbInst.name,
    status,
    phone,
    qrCode,
    profilePicUrl,
    profileName,
    warmupProgress: warmup.warmupProgress,
    heatScore: warmup.heatScore,
    activeWarmupType: warmup.activeWarmupType,
    isMatured: warmup.isMatured,
    warmupCampaignId: warmup.warmupCampaignId,
    warmupPoolId: warmup.warmupPoolId,
    proxy: dbInst.proxy,
    updatedAt: dbInst.updatedAt,
    dailyMsgCount,
    campaignDailyMsgCount,
    warmupDailyMsgCount,
    hourlyMsgCount,
    healthScore: dbInst.healthScore,
    lastMessageAt,
    isInCooldown,
    protectionScore,
    alerts,
    unrepliedMsgCount: dbInst.unrepliedMsgCount,
    maxUnrepliedLimit: dbInst.maxUnrepliedLimit,
    unrepliedBlockEnabled: dbInst.unrepliedBlockEnabled,
    allowCampaigns,
    isOfficial: dbInst.isOfficial ?? false,
    autoWarmup: dbInst.autoWarmup ?? false,
    companyId: dbInst.companyId ?? null,
    maxDailyLimit: dbInst.maxDailyLimit ?? 200,
    dailyLimitToday: dbInst.dailyLimitToday ?? 200,
    campaignDailyLimit: dbInst.campaignDailyLimit ?? 200,
    warmupDailyLimit: dbInst.warmupDailyLimit ?? 100,
    inheritPreviousDayLimits: dbInst.inheritPreviousDayLimits ?? false,
    warmupStage: warmup.warmupStage,
  };
}
