import { prisma } from '../../lib/prisma';
import { queueWarmupMessage } from '../../lib/warmup-queue';
import {
  allocateDailyQuota,
  calculateHeatScore,
  getCurrentShift,
  getMsUntilNextBusinessWindow,
  getMsUntilNextShift,
  getMsUntilTomorrowStart,
  getRampUpTarget,
  isSameCalendarDayInBRT,
  isWeekend,
  isWithinBusinessHours,
  type DayShift,
} from '../../lib/warmup-schedule';
import { isInstanceWithinHourlyLimit } from '../../lib/warmup-rate-limiter';
import { generateDailyLimitWithJitter } from '../../lib/chip-router';

async function promoteChipWarmupStage(
  sourceInstance: string,
  targetInstance?: string | null
) {
  try {
    const allChipCampaigns = await prisma.warmupCampaign.findMany({
      where: { sourceInstance },
      select: { targetPhone: true },
    });
    const distinctContacts = new Set(allChipCampaigns.map((c) => c.targetPhone))
      .size;

    if (distinctContacts >= 2) {
      await prisma.whatsAppInstance.updateMany({
        where: { name: sourceInstance },
        data: { warmupStage: 'MATURED', allowCampaigns: true },
      });
      console.log(
        `[Warmup Worker] Chip ${sourceInstance} MATURADO com ${distinctContacts} contatos aquecidos. Disparos liberados!`
      );
    } else {
      await prisma.whatsAppInstance.updateMany({
        where: { name: sourceInstance },
        data: { warmupStage: 'EXPANSION' },
      });
      console.log(
        `[Warmup Worker] Chip ${sourceInstance} concluiu Fase 1 (Fundação). Avançou para Fase 2 (Expansão de Rede).`
      );
    }

    if (targetInstance) {
      await prisma.whatsAppInstance.updateMany({
        where: { name: targetInstance },
        data: { allowCampaigns: true },
      });
    }
  } catch (promoErr: any) {
    console.warn(
      '[Warmup Worker] Erro ao atualizar estágio do chip:',
      promoErr?.message
    );
  }
}

export async function rolloverCampaignDayIfNeeded<
  T extends Record<string, any>,
>(campaign: T): Promise<T> {
  if (!campaign.lastMessageAt) return campaign;
  const lastSentDate = new Date(campaign.lastMessageAt);
  const isNewCalendarDay = !isSameCalendarDayInBRT(new Date(), lastSentDate);
  if (!isNewCalendarDay) return campaign;

  const campaignId = campaign.id;
  console.log(
    `[Warmup Worker] Mudança de dia do calendário detectada para campanha ${campaignId}. Reiniciando contadores.`
  );

  const weekend = isWeekend();
  const nextDay = campaign.currentDay + 1;
  const isPastEnd = nextDay > campaign.totalDays;

  let newCurrentDay = nextDay;
  let newStatus: 'RUNNING' | 'COMPLETED' = 'RUNNING';
  let nextTarget = getRampUpTarget(
    nextDay,
    campaign.initialMsgsPerDay,
    campaign.maxMsgsPerDay,
    weekend
  );

  if (isPastEnd) {
    if (campaign.continuousMode) {
      newCurrentDay = campaign.totalDays;
      newStatus = 'RUNNING';
      nextTarget = campaign.maxMsgsPerDay;
    } else {
      newCurrentDay = nextDay;
      newStatus = 'COMPLETED';
    }
    await promoteChipWarmupStage(
      campaign.sourceInstance,
      campaign.targetInstance
    );
  }

  try {
    const instObj = await prisma.whatsAppInstance.findUnique({
      where: { name: campaign.sourceInstance },
      select: { maxDailyLimit: true },
    });
    const newDailyLimitToday = generateDailyLimitWithJitter(
      instObj?.maxDailyLimit || 200
    );
    await prisma.whatsAppInstance.updateMany({
      where: { name: campaign.sourceInstance },
      data: { dailyLimitToday: newDailyLimitToday },
    });
  } catch (jErr: any) {
    console.warn(
      '[Warmup Worker] Erro ao atualizar dailyLimitToday com jitter:',
      jErr?.message
    );
  }

  const totalLogs = await prisma.warmupLog.count({ where: { campaignId } });
  const successLogs = await prisma.warmupLog.count({
    where: { campaignId, status: 'SENT' },
  });
  const successRate = totalLogs > 0 ? successLogs / totalLogs : 1;
  const heatScore = calculateHeatScore(
    newCurrentDay,
    campaign.totalDays,
    successRate
  );
  const newQuota = allocateDailyQuota(nextTarget);

  return (await prisma.warmupCampaign.update({
    where: { id: campaignId },
    data: {
      currentDay: newCurrentDay,
      msgsSentToday: 0,
      targetMsgsToday: nextTarget,
      heatScore,
      status: newStatus,
      morningQuota: newQuota.morning,
      afternoonQuota: newQuota.afternoon,
      eveningQuota: newQuota.evening,
      msgsMorningSent: 0,
      msgsAfternoonSent: 0,
      msgsEveningSent: 0,
    },
  })) as unknown as T;
}

/**
 * Executa todas as verificações pré-envio (rest period, janela comercial, cotas e rate limit).
 * Retorna `true` se o worker deve pausar/reagendar e abortar o envio imediato.
 */
export async function checkPreSendGates(
  campaign: any,
  sourceInstance: string,
  targetPhone: string
): Promise<boolean> {
  const campaignId = campaign.id;

  if (campaign.restPeriodUntil && campaign.restPeriodUntil > new Date()) {
    const msRemaining = campaign.restPeriodUntil.getTime() - Date.now();
    console.log(
      `[Warmup Worker] Campanha em rest period. Reagendando em ${Math.round(msRemaining / 60000)} min.`
    );
    await queueWarmupMessage(
      { campaignId, sourceInstance, targetPhone },
      msRemaining,
      msRemaining * 0.1
    );
    return true;
  }

  if (!isWithinBusinessHours(campaign.startHour, campaign.endHour)) {
    const msUntilWindow = getMsUntilNextBusinessWindow(
      campaign.startHour,
      campaign.endHour
    );
    console.log(
      `[Warmup Worker] Fora do horário comercial. Agendando para ${Math.round(msUntilWindow / 3600000)}h.`
    );
    const jitter = Math.floor(Math.random() * 25 + 5) * 60 * 1000;
    await queueWarmupMessage(
      { campaignId, sourceInstance, targetPhone, isFirstMessageOfDay: true },
      msUntilWindow + jitter,
      60 * 1000
    );
    return true;
  }

  if (campaign.msgsSentToday >= campaign.targetMsgsToday) {
    console.log(
      `[Warmup Worker] Cota diária atingida (${campaign.msgsSentToday}/${campaign.targetMsgsToday}). Parando por hoje e agendando próximo dia.`
    );
    const delayMs = getMsUntilTomorrowStart(campaign.startHour);
    await queueWarmupMessage(
      { campaignId, sourceInstance, targetPhone, isFirstMessageOfDay: true },
      delayMs,
      60 * 1000
    );
    return true;
  }

  const chipInstance = await prisma.whatsAppInstance.findUnique({
    where: { name: sourceInstance },
    select: {
      dailyMsgCount: true,
      dailyLimitToday: true,
      maxDailyLimit: true,
    },
  });
  const chipDailyCap =
    chipInstance?.dailyLimitToday || chipInstance?.maxDailyLimit || 200;
  if (chipInstance && chipInstance.dailyMsgCount >= chipDailyCap) {
    console.log(
      `[Warmup Worker] Chip ${sourceInstance} atingiu a cota diária global com jitter (${chipInstance.dailyMsgCount}/${chipDailyCap}). Parando por hoje.`
    );
    const delayMs = getMsUntilTomorrowStart(campaign.startHour);
    await queueWarmupMessage(
      { campaignId, sourceInstance, targetPhone, isFirstMessageOfDay: true },
      delayMs,
      60 * 1000
    );
    return true;
  }

  const totalAllocated =
    campaign.morningQuota + campaign.afternoonQuota + campaign.eveningQuota;
  if (totalAllocated > 0) {
    const currentShift = getCurrentShift(campaign.startHour, campaign.endHour);
    if (currentShift) {
      const shiftSent: Record<DayShift, number> = {
        morning: campaign.msgsMorningSent,
        afternoon: campaign.msgsAfternoonSent,
        evening: campaign.msgsEveningSent,
      };
      const shiftQuota: Record<DayShift, number> = {
        morning: campaign.morningQuota,
        afternoon: campaign.afternoonQuota,
        evening: campaign.eveningQuota,
      };
      if (shiftSent[currentShift] >= shiftQuota[currentShift]) {
        const msUntilNext = getMsUntilNextShift(
          currentShift,
          campaign.startHour,
          campaign.endHour
        );
        console.log(
          `[Warmup Worker] Subcota do turno '${currentShift}' atingida (${shiftSent[currentShift]}/${shiftQuota[currentShift]}). Aguardando próximo turno em ${Math.round(msUntilNext / 60000)} min.`
        );
        await queueWarmupMessage(
          {
            campaignId,
            sourceInstance,
            targetPhone,
            isFirstMessageOfDay: true,
          },
          msUntilNext,
          5 * 60 * 1000
        );
        return true;
      }
    }
  }

  const withinHourly = await isInstanceWithinHourlyLimit(sourceInstance);
  if (!withinHourly) {
    console.log(
      `[Warmup Worker] Rate limit horário atingido para ${sourceInstance}. Aguardando 20 min.`
    );
    await queueWarmupMessage(
      { campaignId, sourceInstance, targetPhone },
      20 * 60 * 1000,
      5 * 60 * 1000
    );
    return true;
  }

  return false;
}
