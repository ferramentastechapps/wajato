import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import {
  allocateDailyQuota,
  getCurrentShift,
  getRampUpTarget,
  isSameCalendarDayInBRT,
  isWeekend,
} from '../lib/warmup-schedule';

/**
 * Agenda tarefa diária recorrente em UTC exato (`utcHour`:`utcMinute`).
 */
export function scheduleDailyUtcTask(
  utcHour: number,
  utcMinute: number,
  taskLabel: string,
  runner: () => Promise<void>
): void {
  function getMsUntilNextRun(): number {
    const now = new Date();
    const next = new Date(now);
    next.setUTCHours(utcHour, utcMinute, 0, 0);
    if (next.getTime() <= now.getTime()) {
      next.setUTCDate(next.getUTCDate() + 1);
    }
    return next.getTime() - now.getTime();
  }

  async function executeAndReschedule(): Promise<void> {
    await runner();
    setTimeout(() => {
      executeAndReschedule().catch((err) =>
        logger.error(`[Scheduler] Erro recorrente (${taskLabel}):`, err)
      );
    }, getMsUntilNextRun());
  }

  const msUntilFirst = getMsUntilNextRun();
  logger.info(
    `[Scheduler] ${taskLabel} agendado em ${Math.round(msUntilFirst / 3600000)}h.`
  );
  setTimeout(() => {
    executeAndReschedule().catch((err) =>
      logger.error(`[Scheduler] Erro na execução (${taskLabel}):`, err)
    );
  }, msUntilFirst);
}

/**
 * Recupera campanhas de aquecimento em RUNNING que estejam sem job na fila.
 */
export async function healStuckWarmupCampaigns(): Promise<void> {
  const { warmupQueue, queueWarmupMessage } =
    await import('../lib/warmup-queue');
  try {
    const runningCampaigns = await prisma.warmupCampaign.findMany({
      where: { status: 'RUNNING' },
    });
    if (runningCampaigns.length === 0) return;

    const delayedJobs = await warmupQueue.getJobs([
      'delayed',
      'waiting',
      'active',
    ]);
    const activeCampaignIds = new Set(
      delayedJobs.map((j) => j.data?.campaignId).filter(Boolean)
    );
    const now = new Date();

    for (let campaign of runningCampaigns) {
      if (
        campaign.lastMessageAt &&
        !isSameCalendarDayInBRT(now, campaign.lastMessageAt)
      ) {
        if (campaign.msgsSentToday >= campaign.targetMsgsToday) {
          logger.info(
            `[Scheduler] 🌅 Reset de novo dia detectado para campanha ${campaign.name || campaign.id}. Atualizando contadores...`
          );
          const nextDay = campaign.currentDay + 1;
          const isPastEnd = nextDay > campaign.totalDays;

          let newCurrentDay = nextDay;
          let newStatus: 'RUNNING' | 'COMPLETED' = 'RUNNING';
          let nextTarget = getRampUpTarget(
            nextDay,
            campaign.initialMsgsPerDay,
            campaign.maxMsgsPerDay,
            isWeekend()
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
          }

          const newDayQuota = allocateDailyQuota(nextTarget);
          campaign = await prisma.warmupCampaign.update({
            where: { id: campaign.id },
            data: {
              currentDay: newCurrentDay,
              msgsSentToday: 0,
              targetMsgsToday: nextTarget,
              status: newStatus,
              morningQuota: newDayQuota.morning,
              afternoonQuota: newDayQuota.afternoon,
              eveningQuota: newDayQuota.evening,
              msgsMorningSent: 0,
              msgsAfternoonSent: 0,
              msgsEveningSent: 0,
            },
          });
        }
      }

      if (
        !activeCampaignIds.has(campaign.id) &&
        campaign.msgsSentToday < campaign.targetMsgsToday
      ) {
        const totalAllocated =
          campaign.morningQuota +
          campaign.afternoonQuota +
          campaign.eveningQuota;
        if (totalAllocated > 0) {
          const shift = getCurrentShift(campaign.startHour, campaign.endHour);
          if (shift) {
            const sent: Record<string, number> = {
              morning: campaign.msgsMorningSent,
              afternoon: campaign.msgsAfternoonSent,
              evening: campaign.msgsEveningSent,
            };
            const quota: Record<string, number> = {
              morning: campaign.morningQuota,
              afternoon: campaign.afternoonQuota,
              evening: campaign.eveningQuota,
            };
            if (sent[shift] >= quota[shift]) {
              logger.info(
                `[Scheduler] ⏳ Campanha ${campaign.name || campaign.id} travada mas subcota do turno '${shift}' já foi atingida. Aguardando próximo turno.`
              );
              continue;
            }
          }
        }

        logger.info(
          `[Scheduler] 🩹 Detectada campanha de aquecimento travada: ${campaign.name || campaign.id}. Recuperando...`
        );
        await queueWarmupMessage(
          {
            campaignId: campaign.id,
            sourceInstance: campaign.sourceInstance,
            targetPhone: campaign.targetPhone,
            isFirstMessageOfDay: true,
          },
          15000,
          5000
        );
      }
    }
  } catch (err: any) {
    logger.error(
      '[Scheduler] Erro no auto-healing de campanhas de aquecimento:',
      err.message
    );
  }
}

/**
 * Sincroniza status real das instâncias na Evolution API com o banco de dados.
 */
export async function syncWhatsAppInstancesWithEvolution(): Promise<void> {
  try {
    const { evolutionApi } = await import('../lib/evolution');
    const apiInstances = await evolutionApi.fetchInstances();
    if (!Array.isArray(apiInstances)) return;

    for (const apiInst of apiInstances) {
      if (!apiInst.name) continue;
      const isOpen = apiInst.connectionStatus === 'open';
      const dbInst = await prisma.whatsAppInstance.findUnique({
        where: { name: apiInst.name },
      });
      if (!dbInst) continue;

      if (isOpen) {
        if (dbInst.status !== 'CONNECTED' || dbInst.healthScore < 50) {
          logger.info(
            `[InstanceHealer] Restaurando instância ${dbInst.name} para CONNECTED (saúde: 90).`
          );
          await prisma.whatsAppInstance.update({
            where: { name: dbInst.name },
            data: {
              status: 'CONNECTED',
              healthScore: Math.max(dbInst.healthScore, 90),
            },
          });
        }
      } else if (dbInst.status !== 'DISCONNECTED' || dbInst.allowCampaigns) {
        logger.warn(
          `[InstanceHealer] Instância ${dbInst.name} fechada na Evolution API. Marcando DISCONNECTED.`
        );
        await prisma.whatsAppInstance.update({
          where: { name: dbInst.name },
          data: { status: 'DISCONNECTED', allowCampaigns: false },
        });
      }
    }
  } catch (err: any) {
    logger.error(
      '[InstanceHealer] Erro ao sincronizar status de instâncias:',
      err?.message
    );
  }
}
