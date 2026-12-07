import { prisma } from '../lib/prisma';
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
  isInstanceWithinHourlyLimit,
} from '../lib/warmup-rate-limiter';

/**
 * Detecta virada de dia calendário em BRT e atualiza dia atual, meta, heatScore e auto-promoção dos chips.
 */
export async function advancePoolCalendarDayIfNeeded(
  pool: any,
  poolId: string
): Promise<any> {
  if (!pool.lastMessageAt) return pool;

  const lastSentDate = new Date(pool.lastMessageAt);
  const today = new Date();
  if (isSameCalendarDayInBRT(today, lastSentDate)) return pool;

  console.log(
    `[Warmup Pool Worker] Mudança de dia do calendário detectada para pool ${poolId}. Reiniciando contadores.`
  );

  const nextDay = pool.currentDay + 1;
  const isPastEnd = nextDay > pool.totalDays;

  let newCurrentDay = nextDay;
  let newStatus: 'RUNNING' | 'COMPLETED' = 'RUNNING';
  let nextTarget = getRampUpTarget(
    nextDay,
    pool.initialMsgsPerDay,
    pool.maxMsgsPerDay,
    isWeekend()
  );

  if (isPastEnd) {
    if (pool.continuousMode) {
      newCurrentDay = pool.totalDays;
      newStatus = 'RUNNING';
      nextTarget = pool.maxMsgsPerDay;
    } else {
      newCurrentDay = nextDay;
      newStatus = 'COMPLETED';
    }

    try {
      await prisma.whatsAppInstance.updateMany({
        where: { name: { in: pool.instanceNames } },
        data: { allowCampaigns: true },
      });
    } catch (promoErr: any) {
      console.warn(
        '[Warmup Pool Worker] Erro ao auto-promover chips do pool:',
        promoErr?.message
      );
    }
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

  return prisma.warmupPool.update({
    where: { id: poolId },
    data: {
      currentDay: newCurrentDay,
      msgsSentToday: 0,
      targetMsgsToday: nextTarget,
      heatScore,
      status: newStatus,
    },
  });
}

/**
 * Valida rest period, janela comercial, meta diária, instâncias conectadas e lock de slot.
 * Retorna `null` se o job foi reagendado/interrompido; caso contrário retorna remetente, destinatário e telefone.
 */
export async function preparePoolDispatchContext(params: {
  pool: any;
  poolId: string;
  senderInstance?: string;
  receiverInstance?: string;
}): Promise<{
  finalSender: string;
  finalReceiver: string;
  targetPhone: string;
} | null> {
  const { pool, poolId, senderInstance, receiverInstance } = params;

  if (pool.restPeriodUntil && pool.restPeriodUntil > new Date()) {
    const msRemaining = pool.restPeriodUntil.getTime() - Date.now();
    console.log(
      `[Warmup Pool Worker] Pool em descanso. Agendando para daqui ${Math.round(msRemaining / 60000)} min.`
    );
    await queuePoolMessage(
      { poolId, senderInstance, receiverInstance },
      msRemaining,
      msRemaining * 0.1
    );
    return null;
  }

  if (!isWithinBusinessHours(pool.startHour, pool.endHour)) {
    const msUntilWindow = getMsUntilNextBusinessWindow(
      pool.startHour,
      pool.endHour
    );
    console.log(
      `[Warmup Pool Worker] Fora do horário comercial. Agendando para daqui ${Math.round(msUntilWindow / 3600000)}h.`
    );
    const jitter = Math.floor(Math.random() * 20 + 5) * 60 * 1000;
    await queuePoolMessage(
      { poolId, isFirstMessageOfDay: true },
      msUntilWindow + jitter,
      jitter
    );
    return null;
  }

  if (pool.msgsSentToday >= pool.targetMsgsToday) {
    console.log(
      `[Warmup Pool Worker] Limite diário atingido (${pool.msgsSentToday}/${pool.targetMsgsToday}) para o pool ${poolId}. Agendando próximo dia.`
    );
    const delayMs = getMsUntilTomorrowStart(pool.startHour);
    await queuePoolMessage(
      { poolId, isFirstMessageOfDay: true },
      delayMs,
      delayMs * 0.1 + 60000
    );
    return null;
  }

  let finalSender = senderInstance;
  let finalReceiver = receiverInstance;

  if (!finalSender || !finalReceiver) {
    const activeInstances: string[] = pool.instanceNames;
    if (activeInstances.length < 2) {
      console.error(
        `[Warmup Pool Worker] O pool ${poolId} precisa de no mínimo 2 instâncias.`
      );
      return null;
    }

    finalSender =
      activeInstances[Math.floor(Math.random() * activeInstances.length)];
    const potentialReceivers = activeInstances.filter(
      (name) => name !== finalSender
    );
    finalReceiver =
      potentialReceivers[Math.floor(Math.random() * potentialReceivers.length)];
  }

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
    console.log(
      `[Warmup Pool Worker] Uma das instâncias (${finalSender} ou ${finalReceiver}) não está pronta ou conectada. Remarcando.`
    );
    await queuePoolMessage({ poolId }, 120000, 30000);
    return null;
  }

  const senderHourlyOk = await isInstanceWithinHourlyLimit(finalSender);
  if (!senderHourlyOk) {
    console.log(
      `[Warmup Pool Worker] Instância remetente ${finalSender} excedeu limites por hora. Aguardando.`
    );
    await queuePoolMessage({ poolId }, 600000, 120000);
    return null;
  }

  const acquired = await acquireInstanceSlot(finalSender);
  if (!acquired) {
    console.log(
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
