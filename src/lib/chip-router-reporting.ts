import { prisma } from './prisma';
import { redisConnection } from './redis';
import { logger } from './logger';
import {
  type ChipTrafficCategory,
  getChipCategoryDailyCount,
  getInstanceDailyCount,
  getTodayBRT,
  recordChipCategoryDailyMessage,
} from './warmup-rate-limiter';
import {
  recordChipDailyLimitPausedAt,
  recordChipHealthEvent,
  recordChipUnrepliedPausedAt,
} from './chip-protection-telemetry';
import {
  canReuseDbCountsFromYesterday,
  resolveNextDayCategoryLimits,
} from './chip-daily-reset-limits';
import { saveChipDisconnectionAnalysis } from './chip-disconnection-analysis';
import { buildChipPauseAlertMessage } from './chip-pause-alert';
import { sendSystemAlert } from './system-alert';

const DAILY_RESET_DATE_KEY = 'chip:daily_reset:last_date_brt';
const DAILY_RESET_LOCK_KEY = 'chip:daily_reset:lock';
const DAILY_RESET_DATE_TTL_SECONDS = 7 * 24 * 60 * 60;
const DAILY_RESET_LOCK_TTL_SECONDS = 60;

/**
 * Gera um limite diário com variação natural (jitter) de ±10 mensagens (ex: 190 a 210 para base 200).
 * Impede que o WhatsApp detecte automação por limites fixos idênticos todo dia.
 */
export function generateDailyLimitWithJitter(baseLimit: number = 200): number {
  const safeBase = baseLimit > 0 ? baseLimit : 200;
  const jitter = Math.floor(Math.random() * 21) - 10;
  return Math.max(10, safeBase + jitter);
}

/**
 * Registra leitura de mensagem (READ) confirmada para o chip, acumulando score de engajamento por hora
 */
export async function recordChipReadEngagement(
  instanceName: string
): Promise<void> {
  try {
    const currentHourBRT = (new Date().getUTCHours() - 3 + 24) % 24;
    const key = `chip:${instanceName}:reads_hour:${currentHourBRT}`;
    await redisConnection.incr(key);
    await redisConnection.expire(key, 7 * 24 * 60 * 60);
  } catch (err: unknown) {
    logger.error(
      '[ChipRouter] Erro ao registrar engajamento de leitura do chip:',
      { error: err instanceof Error ? err.message : undefined }
    );
  }
}

async function syncDailyLimitPauseState(
  instanceName: string,
  instance: {
    dailyMsgCount?: number;
    dailyLimitToday?: number;
    maxDailyLimit?: number;
    campaignDailyMsgCount?: number;
    campaignDailyLimit?: number;
  }
): Promise<{ count: number; limit: number; campaign: boolean } | null> {
  const totalCap = instance.dailyLimitToday || instance.maxDailyLimit || 200;
  const campaignCap =
    instance.campaignDailyLimit ??
    instance.dailyLimitToday ??
    instance.maxDailyLimit ??
    200;
  const campaignCount = instance.campaignDailyMsgCount ?? 0;
  const totalCount = instance.dailyMsgCount ?? 0;
  const reachedCampaign = campaignCount >= campaignCap;
  const reachedDailyLimit = reachedCampaign || totalCount >= totalCap;
  if (!reachedDailyLimit) return null;
  const firstPause = await recordChipDailyLimitPausedAt(instanceName);
  if (!firstPause) return null;
  return reachedCampaign
    ? { count: campaignCount, limit: campaignCap, campaign: true }
    : { count: totalCount, limit: totalCap, campaign: false };
}

async function syncSuccessHealthAndPauseState(
  instanceName: string,
  instance: {
    healthScore: number;
    unrepliedBlockEnabled: boolean;
    unrepliedMsgCount: number;
    maxUnrepliedLimit: number;
    dailyMsgCount?: number;
    dailyLimitToday?: number;
    maxDailyLimit?: number;
    campaignDailyMsgCount?: number;
    campaignDailyLimit?: number;
    companyId?: string | null;
  } | null
): Promise<void> {
  if (!instance) return;
  const clampedScore = Math.min(100, instance.healthScore);
  if (instance.healthScore > 100) {
    await prisma.whatsAppInstance.update({
      where: { name: instanceName },
      data: { healthScore: 100 },
    });
  }

  const dailyLimitPause = await syncDailyLimitPauseState(
    instanceName,
    instance
  );

  const reachedUnrepliedLimit =
    instance.unrepliedBlockEnabled &&
    instance.unrepliedMsgCount >= instance.maxUnrepliedLimit;
  let unrepliedPause: { count: number; limit: number } | null = null;
  if (reachedUnrepliedLimit) {
    const firstPause = await recordChipUnrepliedPausedAt(instanceName);
    if (firstPause) {
      unrepliedPause = {
        count: instance.unrepliedMsgCount,
        limit: instance.maxUnrepliedLimit,
      };
    }
  }

  const alertMessage = buildChipPauseAlertMessage({
    instanceName,
    unreplied: unrepliedPause,
    dailyLimit: dailyLimitPause,
  });
  if (alertMessage) {
    await sendSystemAlert(alertMessage, {
      companyId: instance.companyId ?? null,
    }).catch(() => false);
  }

  if (!reachedUnrepliedLimit) return;

  if (instance.unrepliedMsgCount === instance.maxUnrepliedLimit) {
    await recordChipHealthEvent(instanceName, {
      type: 'UNREPLIED_PAUSE',
      reason: `Pausado por segurança ao atingir ${instance.unrepliedMsgCount}/${instance.maxUnrepliedLimit} mensagens consecutivas sem resposta`,
      delta: 0,
      previousScore: clampedScore,
      newScore: clampedScore,
      category: 'PAUSE',
    });
  }
}

/**
 * Registra o sucesso de um envio em um chip (separando contadores de disparo e aquecimento quando informado)
 */
export async function reportChipSuccess(
  instanceName: string,
  category?: ChipTrafficCategory
): Promise<void> {
  try {
    await prisma.whatsAppInstance.updateMany({
      where: { name: instanceName },
      data: {
        dailyMsgCount: { increment: 1 },
        ...(category === 'CAMPAIGN'
          ? { campaignDailyMsgCount: { increment: 1 } }
          : {}),
        ...(category === 'WARMUP'
          ? { warmupDailyMsgCount: { increment: 1 } }
          : {}),
        healthScore: { increment: 1 },
        unrepliedMsgCount: { increment: 1 },
      },
    });

    if (category) {
      await recordChipCategoryDailyMessage(instanceName, category).catch(
        () => 0
      );
    }

    const instance = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
    });
    await syncSuccessHealthAndPauseState(instanceName, instance);
  } catch (error: unknown) {
    logger.error(
      '[ChipRouter] Erro ao reportar sucesso do chip:',
      error instanceof Error ? error : { error: String(error) }
    );
  }
}

/**
 * Registra uma falha de envio em um chip
 */
export async function reportChipFailure(
  instanceName: string,
  errorMsg: string
): Promise<void> {
  try {
    logger.warn(
      `[ChipRouter] Registrando falha para a instância ${instanceName}. Erro: ${errorMsg}`
    );

    const instance = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
    });
    if (!instance) return;

    const lower = errorMsg.toLowerCase();
    const isExplicitLogout = [
      'logout',
      'logged out',
      'session expired',
      'unauthorized',
      '401',
    ].some((term) => lower.includes(term));

    const isTransient = [
      'connection closed',
      'socket hang up',
      'econnreset',
      '428',
      'stream errored',
    ].some((term) => lower.includes(term));

    const penalty = isExplicitLogout ? 20 : isTransient ? 1 : 3;
    const newScore = Math.max(0, instance.healthScore - penalty);

    const shouldDisconnect = newScore <= 0 || isExplicitLogout;
    await prisma.whatsAppInstance.update({
      where: { name: instanceName },
      data: {
        healthScore: newScore,
        status: shouldDisconnect ? 'DISCONNECTED' : instance.status,
      },
    });
    if (shouldDisconnect && instance.status !== 'DISCONNECTED') {
      await saveChipDisconnectionAnalysis(instanceName);
    }
    await recordChipHealthEvent(instanceName, {
      type: 'FAILURE',
      reason: errorMsg || 'Falha no envio',
      delta: newScore - instance.healthScore,
      previousScore: instance.healthScore,
      newScore,
      category: isExplicitLogout
        ? 'LOGOUT'
        : isTransient
          ? 'TRANSIENT'
          : 'SEND_ERROR',
    });
    if (!shouldDisconnect && instance.status === 'CONNECTED') {
      import('./chip-pre-disconnect-alert')
        .then(({ checkChipPreDisconnectionRisk }) =>
          checkChipPreDisconnectionRisk(instanceName)
        )
        .catch(() => {});
    }
  } catch (error: unknown) {
    logger.error(
      '[ChipRouter] Erro ao reportar falha do chip:',
      error instanceof Error ? error : { error: String(error) }
    );
  }
}

async function syncSingleChipDailyCounters(params: {
  inst: {
    id: string;
    name: string;
    maxDailyLimit: number | null;
    campaignDailyLimit: number | null;
    warmupDailyLimit: number | null;
    campaignDailyMsgCount: number | null;
    warmupDailyMsgCount: number | null;
    inheritPreviousDayLimits: boolean | null;
  };
  syncedDailyCount: number;
  now: Date;
  yesterdayDate: Date;
  canUseDbCountsFromYesterday: boolean;
}) {
  const {
    inst,
    syncedDailyCount,
    now,
    yesterdayDate,
    canUseDbCountsFromYesterday,
  } = params;
  const { nextCampaignLimit, nextWarmupLimit } =
    await resolveNextDayCategoryLimits(
      inst,
      yesterdayDate,
      canUseDbCountsFromYesterday
    );
  const combinedCategoryLimits = nextCampaignLimit + nextWarmupLimit;
  const effectiveBaseLimit = Math.max(
    inst.maxDailyLimit || 200,
    combinedCategoryLimits > 0 ? combinedCategoryLimits + 10 : 0
  );
  const newLimitToday = generateDailyLimitWithJitter(effectiveBaseLimit);

  let syncedCampaignCount = 0;
  let syncedWarmupCount = 0;
  if (syncedDailyCount > 0) {
    const [redisCamp, redisWarmup] = await Promise.all([
      getChipCategoryDailyCount(inst.name, 'CAMPAIGN', now).catch(() => 0),
      getChipCategoryDailyCount(inst.name, 'WARMUP', now).catch(() => 0),
    ]);
    syncedCampaignCount =
      Number.isFinite(redisCamp) && redisCamp > 0 ? redisCamp : 0;
    syncedWarmupCount =
      Number.isFinite(redisWarmup) && redisWarmup > 0 ? redisWarmup : 0;
  }

  await prisma.whatsAppInstance.update({
    where: { id: inst.id },
    data: {
      dailyMsgCount: syncedDailyCount,
      campaignDailyMsgCount: syncedCampaignCount,
      warmupDailyMsgCount: syncedWarmupCount,
      dailyLimitToday: newLimitToday,
      ...(inst.inheritPreviousDayLimits
        ? {
            campaignDailyLimit: nextCampaignLimit,
            warmupDailyLimit: nextWarmupLimit,
          }
        : {}),
    },
  });
}

/**
 * Sincroniza o contador diário de mensagens no Postgres com o dia atual em BRT (Redis),
 * zerando chips que ainda não enviaram hoje e renovando o limite diário com jitter.
 */
export async function resetDailyMsgCounters(
  now: Date = new Date(),
  options?: { lastResetDate?: string | null }
): Promise<boolean> {
  try {
    const todayBRT = getTodayBRT(now);
    const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const instances = await prisma.whatsAppInstance.findMany({
      select: {
        id: true,
        name: true,
        maxDailyLimit: true,
        campaignDailyLimit: true,
        warmupDailyLimit: true,
        campaignDailyMsgCount: true,
        warmupDailyMsgCount: true,
        inheritPreviousDayLimits: true,
      },
    });

    const anyInheritEnabled = instances.some((inst) =>
      Boolean(inst.inheritPreviousDayLimits)
    );
    const previousResetDate =
      options?.lastResetDate !== undefined
        ? options.lastResetDate
        : anyInheritEnabled
          ? await redisConnection.get(DAILY_RESET_DATE_KEY).catch(() => null)
          : null;
    const canUseDbCountsFromYesterday =
      anyInheritEnabled &&
      canReuseDbCountsFromYesterday(previousResetDate, yesterdayDate);

    const dailyTotals = await Promise.all(
      instances.map(async (inst) => {
        const redisDailyToday = await getInstanceDailyCount(
          inst.name,
          now
        ).catch(() => 0);
        return Number.isFinite(redisDailyToday) && redisDailyToday > 0
          ? redisDailyToday
          : 0;
      })
    );

    for (let i = 0; i < instances.length; i++) {
      await syncSingleChipDailyCounters({
        inst: instances[i],
        syncedDailyCount: dailyTotals[i],
        now,
        yesterdayDate,
        canUseDbCountsFromYesterday,
      });
    }
    await redisConnection
      .set(DAILY_RESET_DATE_KEY, todayBRT, 'EX', DAILY_RESET_DATE_TTL_SECONDS)
      .catch((err: unknown) => {
        logger.warn('[ChipRouter] Falha ao registrar data do reset diário:', {
          error: err instanceof Error ? err.message : String(err),
        });
      });
    logger.info(
      `[ChipRouter] Contadores diários sincronizados para ${todayBRT} (BRT) com limites aleatórios (jitter) para ${instances.length} chips.`
    );
    return true;
  } catch (error: unknown) {
    logger.error(
      '[ChipRouter] Erro ao resetar contadores diários:',
      error instanceof Error ? error : { error: String(error) }
    );
    return false;
  }
}

/**
 * Garante que o reset diário do dia atual em BRT já foi executado,
 * recuperando viradas perdidas quando o servidor/PC dorme ou reinicia após 00:05 BRT.
 */
export async function ensureDailyChipCountersReset(
  now: Date = new Date()
): Promise<boolean> {
  const todayBRT = getTodayBRT(now);
  try {
    const lastResetDate = await redisConnection.get(DAILY_RESET_DATE_KEY);
    if (lastResetDate === todayBRT) {
      return false;
    }

    const lockAcquired = await redisConnection.set(
      DAILY_RESET_LOCK_KEY,
      '1',
      'EX',
      DAILY_RESET_LOCK_TTL_SECONDS,
      'NX'
    );
    if (lockAcquired !== 'OK') {
      return false;
    }

    try {
      const currentLastReset = await redisConnection.get(DAILY_RESET_DATE_KEY);
      if (currentLastReset === todayBRT) {
        return false;
      }
      return await resetDailyMsgCounters(now, {
        lastResetDate: currentLastReset,
      });
    } finally {
      await redisConnection.del(DAILY_RESET_LOCK_KEY).catch(() => undefined);
    }
  } catch (error: unknown) {
    logger.warn('[ChipRouter] Erro ao verificar reset diário dos chips:', {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}
