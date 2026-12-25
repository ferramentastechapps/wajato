import type { WarmupCampaign } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import {
  claimChipDisconnectAlertCooldown,
  clearChipDisconnectAlertCooldown,
  recordChipHealthEvent,
} from '../lib/chip-protection-telemetry';
import { saveChipDisconnectionAnalysis } from '../lib/chip-disconnection-analysis';
import { sendSystemAlert } from '../lib/system-alert';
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
      executeAndReschedule().catch((err: unknown) =>
        logger.error(
          `[Scheduler] Erro recorrente (${taskLabel}):`,
          err instanceof Error ? err : { error: String(err) }
        )
      );
    }, getMsUntilNextRun());
  }

  const msUntilFirst = getMsUntilNextRun();
  logger.info(
    `[Scheduler] ${taskLabel} agendado em ${Math.round(msUntilFirst / 3600000)}h.`
  );
  setTimeout(() => {
    executeAndReschedule().catch((err: unknown) =>
      logger.error(
        `[Scheduler] Erro na execução (${taskLabel}):`,
        err instanceof Error ? err : { error: String(err) }
      )
    );
  }, msUntilFirst);
}

async function rolloverWarmupCampaignDayIfNeeded(
  campaign: WarmupCampaign,
  now: Date
): Promise<WarmupCampaign> {
  if (
    !campaign.lastMessageAt ||
    isSameCalendarDayInBRT(now, campaign.lastMessageAt) ||
    campaign.msgsSentToday < campaign.targetMsgsToday
  ) {
    return campaign;
  }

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
  return prisma.warmupCampaign.update({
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

function isShiftQuotaReached(campaign: WarmupCampaign): boolean {
  const totalAllocated =
    campaign.morningQuota + campaign.afternoonQuota + campaign.eveningQuota;
  if (totalAllocated <= 0) return false;

  const shift = getCurrentShift(campaign.startHour, campaign.endHour);
  if (!shift) return false;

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
  return sent[shift] >= quota[shift];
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

    for (const rawCampaign of runningCampaigns) {
      const campaign = await rolloverWarmupCampaignDayIfNeeded(
        rawCampaign,
        now
      );

      if (
        activeCampaignIds.has(campaign.id) ||
        campaign.msgsSentToday >= campaign.targetMsgsToday
      ) {
        continue;
      }

      if (isShiftQuotaReached(campaign)) {
        const shift = getCurrentShift(campaign.startHour, campaign.endHour);
        logger.info(
          `[Scheduler] ⏳ Campanha ${campaign.name || campaign.id} travada mas subcota do turno '${shift}' já foi atingida. Aguardando próximo turno.`
        );
        continue;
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
  } catch (err: unknown) {
    logger.error(
      '[Scheduler] Erro no auto-healing de campanhas de aquecimento:',
      {
        error: err instanceof Error ? err.message : String(err),
      }
    );
  }
}

const RECONNECT_GRACE_MS = 6000;

async function confirmInstanceDisconnected(
  instanceName: string,
  recheckDelayMs: number
): Promise<boolean> {
  if (recheckDelayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, recheckDelayMs));
  }
  const { evolutionApi } = await import('../lib/evolution');
  const currentState = await evolutionApi.getConnectionState(instanceName);
  return currentState !== 'CONNECTED';
}

async function sendChipDisconnectAlertWithCooldown(dbInst: {
  name: string;
  companyId: string | null;
}): Promise<void> {
  const canAlert = await claimChipDisconnectAlertCooldown(dbInst.name);
  if (!canAlert) {
    logger.info(
      `[InstanceHealer] Alerta de desconexão suprimido para ${dbInst.name} (cooldown ativo).`
    );
    return;
  }

  const sent = await sendSystemAlert(
    `📵 *Chip Desconectado*\n\n` +
      `📱 Chip: ${dbInst.name}\n` +
      `❌ Status: DISCONNECTED\n\n` +
      `Reconecte o chip para voltar a receber/enviar mensagens.`,
    { companyId: dbInst.companyId }
  );
  if (sent === false) {
    await clearChipDisconnectAlertCooldown(dbInst.name);
  }
}

async function syncSingleInstanceStatus(
  apiInst: {
    name?: string;
    connectionStatus?: string | null;
  },
  recheckDelayMs = RECONNECT_GRACE_MS
): Promise<void> {
  if (!apiInst.name) return;
  const isOpen = apiInst.connectionStatus === 'open';
  const dbInst = await prisma.whatsAppInstance.findUnique({
    where: { name: apiInst.name },
  });
  if (!dbInst) return;

  if (isOpen) {
    if (dbInst.status !== 'CONNECTED' || dbInst.healthScore < 50) {
      logger.info(
        `[InstanceHealer] Restaurando instância ${dbInst.name} para CONNECTED (saúde: 90).`
      );
      const nextScore = Math.max(dbInst.healthScore, 90);
      await prisma.whatsAppInstance.update({
        where: { name: dbInst.name },
        data: {
          status: 'CONNECTED',
          healthScore: nextScore,
        },
      });
      if (nextScore > dbInst.healthScore) {
        await recordChipHealthEvent(dbInst.name, {
          type: 'HEALTH_RESTORED',
          reason: 'Saúde restaurada automaticamente após reconexão',
          delta: nextScore - dbInst.healthScore,
          previousScore: dbInst.healthScore,
          newScore: nextScore,
          category: 'RECOVERY',
        });
      }
    }
    return;
  }

  if (dbInst.status !== 'DISCONNECTED') {
    const confirmedDisconnected = await confirmInstanceDisconnected(
      dbInst.name,
      recheckDelayMs
    );
    if (!confirmedDisconnected) {
      logger.info(
        `[InstanceHealer] Instância ${dbInst.name} reconectou rapidamente após queda momentânea; ignorando falso alerta.`
      );
      if (dbInst.status !== 'CONNECTED') {
        await prisma.whatsAppInstance.update({
          where: { name: dbInst.name },
          data: { status: 'CONNECTED' },
        });
      }
      return;
    }

    logger.warn(
      `[InstanceHealer] Instância ${dbInst.name} fechada na Evolution API. Marcando DISCONNECTED.`
    );
    await prisma.whatsAppInstance.update({
      where: { name: dbInst.name },
      data: { status: 'DISCONNECTED' },
    });
    await saveChipDisconnectionAnalysis(dbInst.name);
    await recordChipHealthEvent(dbInst.name, {
      type: 'DISCONNECTED',
      reason: 'Instância fechada/desconectada na Evolution API',
      delta: 0,
      previousScore: dbInst.healthScore,
      newScore: dbInst.healthScore,
      category: 'LOGOUT',
    });
    await sendChipDisconnectAlertWithCooldown(dbInst);
  }
}

/**
 * Sincroniza status real das instâncias na Evolution API com o banco de dados.
 */
export async function syncWhatsAppInstancesWithEvolution(
  recheckDelayMs = RECONNECT_GRACE_MS
): Promise<void> {
  const graceMs =
    typeof recheckDelayMs === 'number' ? recheckDelayMs : RECONNECT_GRACE_MS;
  try {
    const { evolutionApi } = await import('../lib/evolution');
    const apiInstances = await evolutionApi.fetchInstances();
    if (!Array.isArray(apiInstances)) return;

    for (const apiInst of apiInstances) {
      await syncSingleInstanceStatus(apiInst, graceMs);
    }
  } catch (err: unknown) {
    logger.error('[InstanceHealer] Erro ao sincronizar status de instâncias:', {
      error: err instanceof Error ? err.message : undefined,
    });
  }
}

/**
 * Monitora chips com saúde crítica e envia alertas ao dono.
 */
export async function monitorUnhealthyChips(): Promise<void> {
  try {
    const degradedChips = await prisma.whatsAppInstance.findMany({
      where: {
        status: 'CONNECTED',
        healthScore: { lt: 40 },
      },
      select: { name: true, healthScore: true, allowCampaigns: true },
    });

    if (degradedChips.length === 0) return;

    const critical = degradedChips.filter((c) => c.allowCampaigns);
    if (critical.length === 0) return;

    const chipList = critical
      .map((c) => `• ${c.name}: ${c.healthScore}% saúde`)
      .join('\n');

    await sendSystemAlert(
      `⚠️ *Chips com Saúde Crítica*\n\n` +
        `${chipList}\n\n` +
        `Recomendação: pausar envios por 24h para recuperação.`
    );

    logger.info(
      `[ChipMonitor] Alerta de saúde crítica enviado: ${critical.length} chips`
    );
  } catch (err: unknown) {
    logger.error('[ChipMonitor] Erro ao monitorar chips degradados:', {
      error: err instanceof Error ? err.message : undefined,
    });
  }
}
