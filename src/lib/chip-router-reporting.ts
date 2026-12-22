import { prisma } from './prisma';
import { redisConnection } from './redis';
import { logger } from './logger';
import { getInstanceDailyCount, getTodayBRT } from './warmup-rate-limiter';
import {
  recordChipHealthEvent,
  recordChipUnrepliedPausedAt,
} from './chip-protection-telemetry';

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

async function syncSuccessHealthAndPauseState(
  instanceName: string,
  instance: {
    healthScore: number;
    unrepliedBlockEnabled: boolean;
    unrepliedMsgCount: number;
    maxUnrepliedLimit: number;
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
  const reachedUnrepliedLimit =
    instance.unrepliedBlockEnabled &&
    instance.unrepliedMsgCount >= instance.maxUnrepliedLimit;
  if (!reachedUnrepliedLimit) return;

  await recordChipUnrepliedPausedAt(instanceName);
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
 * Registra o sucesso de um envio em um chip
 */
export async function reportChipSuccess(instanceName: string): Promise<void> {
  try {
    await prisma.whatsAppInstance.updateMany({
      where: { name: instanceName },
      data: {
        dailyMsgCount: { increment: 1 },
        healthScore: { increment: 1 },
        unrepliedMsgCount: { increment: 1 },
      },
    });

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

    await prisma.whatsAppInstance.update({
      where: { name: instanceName },
      data: {
        healthScore: newScore,
        status:
          newScore <= 0 || isExplicitLogout ? 'DISCONNECTED' : instance.status,
      },
    });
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
  } catch (error: unknown) {
    logger.error(
      '[ChipRouter] Erro ao reportar falha do chip:',
      error instanceof Error ? error : { error: String(error) }
    );
  }
}

/**
 * Sincroniza o contador diário de mensagens no Postgres com o dia atual em BRT (Redis),
 * zerando chips que ainda não enviaram hoje e renovando o limite diário com jitter.
 */
export async function resetDailyMsgCounters(
  now: Date = new Date()
): Promise<boolean> {
  try {
    const todayBRT = getTodayBRT(now);
    const instances = await prisma.whatsAppInstance.findMany({
      select: { id: true, name: true, maxDailyLimit: true },
    });
    for (const inst of instances) {
      const newLimitToday = generateDailyLimitWithJitter(
        inst.maxDailyLimit || 200
      );
      const redisDailyToday = await getInstanceDailyCount(inst.name, now).catch(
        () => 0
      );
      const syncedDailyCount =
        Number.isFinite(redisDailyToday) && redisDailyToday > 0
          ? redisDailyToday
          : 0;
      await prisma.whatsAppInstance.update({
        where: { id: inst.id },
        data: {
          dailyMsgCount: syncedDailyCount,
          dailyLimitToday: newLimitToday,
        },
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
      return await resetDailyMsgCounters(now);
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
