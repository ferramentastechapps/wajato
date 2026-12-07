import { prisma } from '@/lib/prisma';
import {
  getInstanceDailyCount,
  getInstanceHourlyCount,
} from '@/lib/warmup-rate-limiter';

interface WarmupProgressAccumulator {
  warmupProgress: number;
  heatScore: number;
  activeWarmupType: 'SINGLE' | 'POOL' | 'MATURED' | 'NONE';
  warmupCampaignId: string | null;
  warmupPoolId: string | null;
  isMatured: boolean;
}

export async function autoRegisterMissingApiInstances(
  apiInstances: any[],
  companyId: string | null | undefined
): Promise<void> {
  if (!Array.isArray(apiInstances) || apiInstances.length === 0) return;

  for (const apiInst of apiInstances) {
    if (!apiInst.name) continue;
    try {
      const exists = await prisma.whatsAppInstance.findUnique({
        where: { name: apiInst.name },
      });
      if (!exists) {
        const phone = apiInst.ownerJid
          ? apiInst.ownerJid.split(':')[0].split('@')[0]
          : null;
        const status =
          apiInst.connectionStatus === 'open'
            ? 'CONNECTED'
            : apiInst.qrcode
              ? 'INITIALIZING'
              : 'DISCONNECTED';
        await prisma.whatsAppInstance.create({
          data: {
            name: apiInst.name,
            phone,
            status,
            profilePicUrl: apiInst.profilePicUrl || null,
            profileName: apiInst.profileName || null,
            qrCode: apiInst.qrcode?.base64 || null,
            companyId: companyId || null,
            healthScore: 100,
          },
        });
      }
    } catch (syncErr: any) {
      console.warn(
        `[Instances Route] Falha ao auto-sincronizar ${apiInst.name}:`,
        syncErr?.message
      );
    }
  }
}

function computeWarmupProgress(
  userCampaigns: Array<{
    id: string;
    currentDay: number;
    totalDays: number;
    heatScore: number;
    status: string;
    continuousMode?: boolean;
  }>,
  userPools: Array<{
    id: string;
    currentDay: number;
    totalDays: number;
    heatScore: number;
    status: string;
    continuousMode?: boolean;
  }>
): WarmupProgressAccumulator {
  const result: WarmupProgressAccumulator = {
    warmupProgress: 0,
    heatScore: 0,
    activeWarmupType: 'NONE',
    warmupCampaignId: null,
    warmupPoolId: null,
    isMatured: false,
  };

  if (userCampaigns.length === 0 && userPools.length === 0) return result;

  let bestProgress = 0;
  let bestHeat = 0;
  let hasCompletedOrContinuous = false;

  const inspectGroup = (
    items: Array<{
      id: string;
      currentDay: number;
      totalDays: number;
      heatScore: number;
      status: string;
      continuousMode?: boolean;
    }>,
    assignId: (id: string) => void
  ) => {
    for (const item of items) {
      const prog = Math.min(
        100,
        Math.round(
          (Math.min(item.currentDay, item.totalDays) / item.totalDays) * 100
        )
      );
      if (prog > bestProgress) bestProgress = prog;
      if (item.heatScore > bestHeat) bestHeat = item.heatScore;
      if (
        item.status === 'COMPLETED' ||
        item.currentDay >= item.totalDays ||
        (item.continuousMode && item.currentDay >= item.totalDays)
      ) {
        hasCompletedOrContinuous = true;
      }
      assignId(item.id);
    }
  };

  inspectGroup(userCampaigns, (id) => {
    if (!result.warmupCampaignId) result.warmupCampaignId = id;
  });
  inspectGroup(userPools, (id) => {
    if (!result.warmupPoolId) result.warmupPoolId = id;
  });

  result.warmupProgress = bestProgress;
  result.heatScore = bestHeat || (bestProgress >= 100 ? 100 : 0);

  if (hasCompletedOrContinuous || bestProgress >= 100) {
    result.isMatured = true;
    result.activeWarmupType = 'MATURED';
    result.warmupProgress = 100;
  } else if (
    userCampaigns.some((c) => c.status === 'RUNNING' || c.status === 'PAUSED')
  ) {
    result.activeWarmupType = 'SINGLE';
  } else if (
    userPools.some((p) => p.status === 'RUNNING' || p.status === 'PAUSED')
  ) {
    result.activeWarmupType = 'POOL';
  }

  return result;
}

export async function syncAndEnrichInstance(dbInst: any, apiInstances: any[]) {
  const apiInst = Array.isArray(apiInstances)
    ? apiInstances.find((i: any) => i.name === dbInst.name)
    : undefined;

  let status = dbInst.status;
  let phone = dbInst.phone;
  let profilePicUrl = dbInst.profilePicUrl;
  let profileName = dbInst.profileName;
  let qrCode = dbInst.qrCode;

  if (apiInst) {
    if (apiInst.connectionStatus === 'open') status = 'CONNECTED';
    else if (apiInst.connectionStatus === 'connecting') status = 'INITIALIZING';
    else status = 'DISCONNECTED';

    if (apiInst.ownerJid) phone = apiInst.ownerJid.split(':')[0].split('@')[0];
    profilePicUrl = apiInst.profilePicUrl || null;
    profileName = apiInst.profileName || null;
    if (status === 'CONNECTED') qrCode = null;

    if (
      dbInst.status !== status ||
      dbInst.phone !== phone ||
      dbInst.profilePicUrl !== profilePicUrl ||
      dbInst.profileName !== profileName ||
      (status === 'CONNECTED' && dbInst.qrCode !== null)
    ) {
      await prisma.whatsAppInstance.update({
        where: { id: dbInst.id },
        data: {
          status,
          phone,
          profilePicUrl,
          profileName,
          qrCode: status === 'CONNECTED' ? null : qrCode,
        },
      });
    }
  } else if (
    Array.isArray(apiInstances) &&
    apiInstances.length > 0 &&
    dbInst.status !== 'DISCONNECTED'
  ) {
    status = 'DISCONNECTED';
    await prisma.whatsAppInstance.update({
      where: { id: dbInst.id },
      data: { status: 'DISCONNECTED', qrCode: null },
    });
  }

  const [userCampaigns, userPools, redisDailyCount, redisHourlyCount, lastLog] =
    await Promise.all([
      prisma.warmupCampaign.findMany({
        where: {
          OR: [
            { sourceInstance: dbInst.name },
            { targetInstance: dbInst.name },
          ],
        },
        orderBy: { currentDay: 'desc' },
      }),
      prisma.warmupPool.findMany({
        where: { instanceNames: { has: dbInst.name } },
        orderBy: { currentDay: 'desc' },
      }),
      getInstanceDailyCount(dbInst.name).catch(() => 0),
      getInstanceHourlyCount(dbInst.name).catch(() => 0),
      prisma.warmupLog.findFirst({
        where: { fromInstance: dbInst.name },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
    ]);

  const warmup = computeWarmupProgress(userCampaigns, userPools);
  const dailyMsgCount = Math.max(dbInst.dailyMsgCount, redisDailyCount);
  const hourlyMsgCount = redisHourlyCount;
  const healthScore = dbInst.healthScore;

  const activeCampaign = userCampaigns.find((c) => c.status === 'RUNNING');
  const isInCooldown = Boolean(
    activeCampaign?.restPeriodUntil &&
    new Date(activeCampaign.restPeriodUntil) > new Date()
  );

  const hasProxy = !!dbInst.proxy;
  const isWarmedOrWarming =
    warmup.activeWarmupType !== 'NONE' || warmup.heatScore >= 70;
  const isBlockedByUnreplied =
    dbInst.unrepliedBlockEnabled &&
    dbInst.unrepliedMsgCount >= dbInst.maxUnrepliedLimit;

  let protectionScore =
    (hasProxy ? 30 : 0) +
    (healthScore >= 70 ? 30 : healthScore >= 40 ? 15 : 0) +
    (isWarmedOrWarming ? 20 : 0) +
    (dailyMsgCount < 160 ? 20 : dailyMsgCount < 200 ? 10 : 0);

  if (isBlockedByUnreplied) protectionScore = 0;

  const alerts: { message: string; severity: 'HIGH' | 'MEDIUM' | 'LOW' }[] = [];
  if (status === 'CONNECTED') {
    if (isBlockedByUnreplied) {
      alerts.push({
        message: `Pausado por segurança: enviou ${dbInst.unrepliedMsgCount} mensagens consecutivas sem nenhuma resposta de clientes.`,
        severity: 'HIGH',
      });
    }
    if (!hasProxy)
      alerts.push({
        message: 'Sem proxy — risco de ban por IP compartilhado',
        severity: 'HIGH',
      });
    if (healthScore < 40)
      alerts.push({
        message: `Saúde crítica (${healthScore}%) — pause envios por 24h`,
        severity: 'HIGH',
      });
    else if (healthScore < 70)
      alerts.push({
        message: `Saúde degradada (${healthScore}%) — monitore de perto`,
        severity: 'LOW',
      });
    if (dailyMsgCount > 160)
      alerts.push({
        message: `${dailyMsgCount}/200 msgs hoje — perto do limite diário`,
        severity: 'MEDIUM',
      });
    if (hourlyMsgCount > 48)
      alerts.push({
        message: `${hourlyMsgCount}/60 msgs/h — perto do limite horário`,
        severity: 'MEDIUM',
      });
    if (warmup.activeWarmupType === 'NONE' && warmup.heatScore < 50) {
      alerts.push({
        message: 'Chip frio — aqueça antes de usar para campanhas',
        severity: 'LOW',
      });
    }
  }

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
    hourlyMsgCount,
    healthScore,
    lastMessageAt: lastLog?.createdAt || null,
    isInCooldown,
    protectionScore,
    alerts,
    unrepliedMsgCount: dbInst.unrepliedMsgCount,
    maxUnrepliedLimit: dbInst.maxUnrepliedLimit,
    unrepliedBlockEnabled: dbInst.unrepliedBlockEnabled,
    allowCampaigns: dbInst.allowCampaigns,
    isOfficial: dbInst.isOfficial ?? false,
    autoWarmup: dbInst.autoWarmup ?? false,
    companyId: dbInst.companyId ?? null,
    maxDailyLimit: dbInst.maxDailyLimit ?? 200,
    dailyLimitToday: dbInst.dailyLimitToday ?? 200,
    warmupStage: dbInst.warmupStage ?? 'FOUNDATION',
  };
}
