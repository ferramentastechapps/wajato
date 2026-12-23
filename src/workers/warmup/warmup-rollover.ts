import type { WarmupCampaign } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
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
import {
  getChipCategoryDailyCount,
  isInstanceWithinHourlyLimit,
} from '../../lib/warmup-rate-limiter';
import { generateDailyLimitWithJitter } from '../../lib/chip-router';
import { syncChipsWarmupStageInDb } from '../../lib/whatsapp/warmup-stage-sync';

async function promoteCompletedTargetInstance(
  targetInstance?: string | null
): Promise<void> {
  if (!targetInstance) return;
  try {
    await prisma.whatsAppInstance.updateMany({
      where: { name: targetInstance },
      data: { allowCampaigns: true },
    });
  } catch (promoErr: unknown) {
    logger.warn('[Warmup Worker] Erro ao liberar disparos do parceiro:', {
      error: promoErr instanceof Error ? promoErr.message : undefined,
    });
  }
}

async function refreshChipDailyLimitJitter(sourceInstance: string) {
  try {
    const instObj = await prisma.whatsAppInstance.findUnique({
      where: { name: sourceInstance },
      select: {
        maxDailyLimit: true,
        campaignDailyLimit: true,
        warmupDailyLimit: true,
      },
    });
    const combinedCategoryLimits =
      (instObj?.campaignDailyLimit ?? 0) + (instObj?.warmupDailyLimit ?? 0);
    const effectiveBase = Math.max(
      instObj?.maxDailyLimit || 200,
      combinedCategoryLimits > 0 ? combinedCategoryLimits + 10 : 0
    );
    const newDailyLimitToday = generateDailyLimitWithJitter(effectiveBase);
    await prisma.whatsAppInstance.updateMany({
      where: { name: sourceInstance },
      data: { dailyLimitToday: newDailyLimitToday },
    });
  } catch (jErr: unknown) {
    logger.warn(
      '[Warmup Worker] Erro ao atualizar dailyLimitToday com jitter:',
      {
        error: jErr instanceof Error ? jErr.message : undefined,
      }
    );
  }
}

async function buildRolloverCampaignUpdate(campaign: WarmupCampaign): Promise<{
  newCurrentDay: number;
  newStatus: 'RUNNING' | 'COMPLETED';
  nextTarget: number;
  heatScore: number;
  newQuota: ReturnType<typeof allocateDailyQuota>;
}> {
  const nextDay = campaign.currentDay + 1;
  let newCurrentDay = nextDay;
  let newStatus: 'RUNNING' | 'COMPLETED' = 'RUNNING';
  let nextTarget = getRampUpTarget(
    nextDay,
    campaign.initialMsgsPerDay,
    campaign.maxMsgsPerDay,
    isWeekend()
  );

  if (nextDay > campaign.totalDays) {
    if (campaign.continuousMode) {
      newCurrentDay = campaign.totalDays;
      nextTarget = campaign.maxMsgsPerDay;
    } else {
      newStatus = 'COMPLETED';
    }
    await promoteCompletedTargetInstance(campaign.targetInstance);
  }

  const totalLogs = await prisma.warmupLog.count({
    where: { campaignId: campaign.id },
  });
  const successLogs = await prisma.warmupLog.count({
    where: { campaignId: campaign.id, status: 'SENT' },
  });
  const successRate = totalLogs > 0 ? successLogs / totalLogs : 1;

  return {
    newCurrentDay,
    newStatus,
    nextTarget,
    heatScore: calculateHeatScore(
      newCurrentDay,
      campaign.totalDays,
      successRate
    ),
    newQuota: allocateDailyQuota(nextTarget),
  };
}

export async function rolloverCampaignDayIfNeeded(
  campaign: WarmupCampaign
): Promise<WarmupCampaign> {
  if (!campaign.lastMessageAt) return campaign;
  if (isSameCalendarDayInBRT(new Date(), new Date(campaign.lastMessageAt))) {
    return campaign;
  }

  logger.info(
    `[Warmup Worker] Mudança de dia do calendário detectada para campanha ${campaign.id}. Reiniciando contadores.`
  );

  await refreshChipDailyLimitJitter(campaign.sourceInstance);
  const { newCurrentDay, newStatus, nextTarget, heatScore, newQuota } =
    await buildRolloverCampaignUpdate(campaign);

  const updated = await prisma.warmupCampaign.update({
    where: { id: campaign.id },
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
  });

  await syncChipsWarmupStageInDb([
    updated.sourceInstance,
    updated.targetInstance,
  ]);

  return updated;
}

async function checkShiftAndHourlyGates(
  campaign: WarmupCampaign,
  sourceInstance: string,
  targetPhone: string
): Promise<boolean> {
  const campaignId = campaign.id;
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
        logger.info(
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

  if (!(await isInstanceWithinHourlyLimit(sourceInstance))) {
    logger.info(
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

async function isBlockedByChipDailyLimit(
  campaign: WarmupCampaign,
  sourceInstance: string,
  targetPhone: string
): Promise<boolean> {
  const chipInstance = await prisma.whatsAppInstance.findUnique({
    where: { name: sourceInstance },
    select: {
      dailyMsgCount: true,
      dailyLimitToday: true,
      maxDailyLimit: true,
      warmupDailyMsgCount: true,
      warmupDailyLimit: true,
    },
  });
  if (!chipInstance) return false;

  const redisWarmupCount = await getChipCategoryDailyCount(
    sourceInstance,
    'WARMUP'
  ).catch(() => 0);
  const effectiveWarmupCount = Math.max(
    chipInstance.warmupDailyMsgCount ?? 0,
    redisWarmupCount
  );
  const warmupCap = chipInstance.warmupDailyLimit ?? 100;
  const chipDailyCap =
    chipInstance.dailyLimitToday || chipInstance.maxDailyLimit || 200;

  if (
    effectiveWarmupCount < warmupCap &&
    chipInstance.dailyMsgCount < chipDailyCap
  ) {
    return false;
  }

  logger.info(
    `[Warmup Worker] Chip ${sourceInstance} atingiu o limite diário de aquecimento (${effectiveWarmupCount}/${warmupCap}, total ${chipInstance.dailyMsgCount}/${chipDailyCap}). Parando por hoje.`
  );
  const delayMs = getMsUntilTomorrowStart(campaign.startHour);
  await queueWarmupMessage(
    {
      campaignId: campaign.id,
      sourceInstance,
      targetPhone,
      isFirstMessageOfDay: true,
    },
    delayMs,
    60 * 1000
  );
  return true;
}

/**
 * Executa todas as verificações pré-envio (rest period, janela comercial, cotas e rate limit).
 * Retorna `true` se o worker deve pausar/reagendar e abortar o envio imediato.
 */
export async function checkPreSendGates(
  campaign: WarmupCampaign,
  sourceInstance: string,
  targetPhone: string
): Promise<boolean> {
  const campaignId = campaign.id;

  if (campaign.restPeriodUntil && campaign.restPeriodUntil > new Date()) {
    const msRemaining = campaign.restPeriodUntil.getTime() - Date.now();
    logger.info(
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
    logger.info(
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
    logger.info(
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

  if (await isBlockedByChipDailyLimit(campaign, sourceInstance, targetPhone)) {
    return true;
  }

  return checkShiftAndHourlyGates(campaign, sourceInstance, targetPhone);
}
