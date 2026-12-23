import type { WarmupPool } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { queuePoolMessage } from '../lib/warmup-pool-queue';
import {
  isWithinBusinessHours,
  getMsUntilNextBusinessWindow,
  getMsUntilTomorrowStart,
  isWeekend,
  getRampUpTarget,
  calculateHeatScore,
  isSameCalendarDayInBRT,
} from '../lib/warmup-schedule';
import {
  acquireInstanceSlot,
  getChipCategoryDailyCount,
  isInstanceWithinHourlyLimit,
} from '../lib/warmup-rate-limiter';
import { syncChipsWarmupStageInDb } from '../lib/whatsapp/warmup-stage-sync';

async function promoteCompletedPoolChips(
  instanceNames: string[]
): Promise<void> {
  try {
    await prisma.whatsAppInstance.updateMany({
      where: { name: { in: instanceNames } },
      data: { warmupStage: 'MATURED', allowCampaigns: true },
    });
  } catch (promoErr: unknown) {
    logger.warn('[Warmup Pool Worker] Erro ao auto-promover chips do pool:', {
      error: promoErr instanceof Error ? promoErr.message : undefined,
    });
  }
}

/**
 * Detecta virada de dia calendário em BRT e atualiza dia atual, meta, heatScore e auto-promoção dos chips.
 */
export async function advancePoolCalendarDayIfNeeded(
  pool: WarmupPool,
  poolId: string
): Promise<WarmupPool> {
  if (!pool.lastMessageAt) return pool;
  if (isSameCalendarDayInBRT(new Date(), new Date(pool.lastMessageAt))) {
    return pool;
  }

  logger.info(
    `[Warmup Pool Worker] Mudança de dia do calendário detectada para pool ${poolId}. Reiniciando contadores.`
  );

  const nextDay = pool.currentDay + 1;
  let newCurrentDay = nextDay;
  let newStatus: 'RUNNING' | 'COMPLETED' = 'RUNNING';
  let nextTarget = getRampUpTarget(
    nextDay,
    pool.initialMsgsPerDay,
    pool.maxMsgsPerDay,
    isWeekend()
  );

  if (nextDay > pool.totalDays) {
    if (pool.continuousMode) {
      newCurrentDay = pool.totalDays;
      nextTarget = pool.maxMsgsPerDay;
    } else {
      newStatus = 'COMPLETED';
    }
    await promoteCompletedPoolChips(pool.instanceNames);
  }

  const totalLogs = await prisma.warmupPoolLog.count({ where: { poolId } });
  const successLogs = await prisma.warmupPoolLog.count({
    where: { poolId, status: 'SENT' },
  });
  const successRate = totalLogs > 0 ? successLogs / totalLogs : 1;
  const heatScore = calculateHeatScore(
    newCurrentDay,
    pool.totalDays,
    successRate
  );

  const updatedPool = await prisma.warmupPool.update({
    where: { id: poolId },
    data: {
      currentDay: newCurrentDay,
      msgsSentToday: 0,
      targetMsgsToday: nextTarget,
      heatScore,
      status: newStatus,
    },
  });

  await syncChipsWarmupStageInDb(updatedPool.instanceNames);
  return updatedPool;
}

async function isPoolBlockedByScheduleOrQuota(params: {
  pool: WarmupPool;
  poolId: string;
  senderInstance?: string;
  receiverInstance?: string;
}): Promise<boolean> {
  const { pool, poolId, senderInstance, receiverInstance } = params;

  if (pool.restPeriodUntil && pool.restPeriodUntil > new Date()) {
    const msRemaining = pool.restPeriodUntil.getTime() - Date.now();
    logger.info(
      `[Warmup Pool Worker] Pool em descanso. Agendando para daqui ${Math.round(msRemaining / 60000)} min.`
    );
    await queuePoolMessage(
      { poolId, senderInstance, receiverInstance },
      msRemaining,
      msRemaining * 0.1
    );
    return true;
  }

  if (!isWithinBusinessHours(pool.startHour, pool.endHour)) {
    const msUntilWindow = getMsUntilNextBusinessWindow(
      pool.startHour,
      pool.endHour
    );
    logger.info(
      `[Warmup Pool Worker] Fora do horário comercial. Agendando para daqui ${Math.round(msUntilWindow / 3600000)}h.`
    );
    const jitter = Math.floor(Math.random() * 20 + 5) * 60 * 1000;
    await queuePoolMessage(
      { poolId, isFirstMessageOfDay: true },
      msUntilWindow + jitter,
      jitter
    );
    return true;
  }

  if (pool.msgsSentToday >= pool.targetMsgsToday) {
    logger.info(
      `[Warmup Pool Worker] Limite diário atingido (${pool.msgsSentToday}/${pool.targetMsgsToday}) para o pool ${poolId}. Agendando próximo dia.`
    );
    const delayMs = getMsUntilTomorrowStart(pool.startHour);
    await queuePoolMessage(
      { poolId, isFirstMessageOfDay: true },
      delayMs,
      delayMs * 0.1 + 60000
    );
    return true;
  }

  return false;
}

function pickPoolParticipants(
  pool: WarmupPool,
  poolId: string,
  senderInstance?: string,
  receiverInstance?: string
): { finalSender: string; finalReceiver: string } | null {
  if (senderInstance && receiverInstance) {
    return { finalSender: senderInstance, finalReceiver: receiverInstance };
  }
  const activeInstances = pool.instanceNames;
  if (activeInstances.length < 2) {
    logger.error(
      `[Warmup Pool Worker] O pool ${poolId} precisa de no mínimo 2 instâncias.`
    );
    return null;
  }
  const finalSender =
    activeInstances[Math.floor(Math.random() * activeInstances.length)];
  const potentialReceivers = activeInstances.filter(
    (name) => name !== finalSender
  );
  const finalReceiver =
    potentialReceivers[Math.floor(Math.random() * potentialReceivers.length)];
  return { finalSender, finalReceiver };
}

/**
 * Valida rest period, janela comercial, meta diária, instâncias conectadas e lock de slot.
 * Retorna `null` se o job foi reagendado/interrompido; caso contrário retorna remetente, destinatário e telefone.
 */
export async function preparePoolDispatchContext(params: {
  pool: WarmupPool;
  poolId: string;
  senderInstance?: string;
  receiverInstance?: string;
}): Promise<{
  finalSender: string;
  finalReceiver: string;
  targetPhone: string;
} | null> {
  const { pool, poolId, senderInstance, receiverInstance } = params;
  if (await isPoolBlockedByScheduleOrQuota(params)) return null;

  const pair = pickPoolParticipants(
    pool,
    poolId,
    senderInstance,
    receiverInstance
  );
  if (!pair) return null;

  const { finalSender, finalReceiver } = pair;
  const senderDb = await prisma.whatsAppInstance.findUnique({
    where: { name: finalSender },
  });
  const receiverDb = await prisma.whatsAppInstance.findUnique({
    where: { name: finalReceiver },
  });

  if (
    !senderDb ||
    !receiverDb ||
    !receiverDb.phone ||
    senderDb.status !== 'CONNECTED' ||
    receiverDb.status !== 'CONNECTED'
  ) {
    logger.info(
      `[Warmup Pool Worker] Uma das instâncias (${finalSender} ou ${finalReceiver}) não está pronta ou conectada. Remarcando.`
    );
    await queuePoolMessage({ poolId }, 120000, 30000);
    return null;
  }

  const redisWarmupCount = await getChipCategoryDailyCount(
    finalSender,
    'WARMUP'
  ).catch(() => 0);
  const effectiveWarmupCount = Math.max(
    senderDb.warmupDailyMsgCount ?? 0,
    redisWarmupCount
  );
  const warmupCap = senderDb.warmupDailyLimit ?? 100;
  const totalCap = senderDb.dailyLimitToday || senderDb.maxDailyLimit || 200;
  if (effectiveWarmupCount >= warmupCap || senderDb.dailyMsgCount >= totalCap) {
    logger.info(
      `[Warmup Pool Worker] Chip ${finalSender} atingiu limite diário de aquecimento (${effectiveWarmupCount}/${warmupCap}, total ${senderDb.dailyMsgCount}/${totalCap}). Reagendando.`
    );
    await queuePoolMessage({ poolId }, 600000, 120000);
    return null;
  }

  if (!(await isInstanceWithinHourlyLimit(finalSender))) {
    logger.info(
      `[Warmup Pool Worker] Instância remetente ${finalSender} excedeu limites por hora. Aguardando.`
    );
    await queuePoolMessage({ poolId }, 600000, 120000);
    return null;
  }

  if (!(await acquireInstanceSlot(finalSender))) {
    logger.info(
      `[Warmup Pool Worker] Instância ${finalSender} ocupada. Re-agendando em 40-90s.`
    );
    await queuePoolMessage(
      { poolId, senderInstance: finalSender, receiverInstance: finalReceiver },
      60000,
      20000
    );
    return null;
  }

  return { finalSender, finalReceiver, targetPhone: receiverDb.phone };
}
