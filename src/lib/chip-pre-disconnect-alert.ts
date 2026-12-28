import { prisma } from './prisma';
import { logger } from './logger';
import {
  buildChipDisconnectionPattern,
  evaluateChipPreDisconnectionRisk,
  type ChipPreDisconnectionAssessment,
  type DisconnectionSampleRow,
} from './chip-disconnection-predictor';
import {
  claimPreDisconnectAlertCooldown,
  clearPreDisconnectAlertCooldown,
  getChipHealthEvents,
} from './chip-protection-telemetry';
import { collapseBurstDuplicates } from './repositories/disconnection-analysis-repository';
import { sendSystemAlert } from './system-alert';
import {
  getInstanceDailyCount,
  getInstanceHourlyCount,
} from './warmup-rate-limiter';

const PATTERN_LOOKBACK_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

async function fetchRecentDisconnectionSamples(
  now: Date
): Promise<DisconnectionSampleRow[]> {
  if (typeof prisma.chipDisconnectionAnalysis?.findMany !== 'function') {
    return [];
  }
  const since = new Date(now.getTime() - PATTERN_LOOKBACK_DAYS * DAY_MS);
  const rows = await prisma.chipDisconnectionAnalysis.findMany({
    where: { disconnectedAt: { gte: since } },
    orderBy: { disconnectedAt: 'desc' },
    select: {
      instanceName: true,
      disconnectedAt: true,
      messagesSentToday: true,
      healthScore: true,
      averageSendIntervalSeconds: true,
    },
  });
  return collapseBurstDuplicates(rows);
}

async function assessConnectedInstance(
  inst: {
    name: string;
    profileName: string | null;
    status: string;
    companyId: string | null;
    isOfficial: boolean;
    healthScore: number;
    dailyMsgCount: number;
    dailyLimitToday: number;
    unrepliedMsgCount: number;
    maxUnrepliedLimit: number;
    unrepliedBlockEnabled: boolean;
    proxy: string | null;
    allowCampaigns: boolean;
    warmupStage: string;
  },
  dedupedHistory: DisconnectionSampleRow[],
  now: Date
): Promise<ChipPreDisconnectionAssessment> {
  const [healthEvents, hourlyMsgCount, redisDailyCount] = await Promise.all([
    getChipHealthEvents(inst.name, 25).catch(() => []),
    getInstanceHourlyCount(inst.name).catch(() => 0),
    getInstanceDailyCount(inst.name, now).catch(() => 0),
  ]);

  const pattern = buildChipDisconnectionPattern(inst.name, dedupedHistory, now);
  return evaluateChipPreDisconnectionRisk(
    {
      ...inst,
      dailyMsgCount: Math.max(inst.dailyMsgCount, redisDailyCount),
      hourlyMsgCount,
    },
    pattern,
    healthEvents,
    now
  );
}

export function formatPreDisconnectionAlertMessage(
  assessment: ChipPreDisconnectionAssessment
): string {
  const levelLabel = assessment.riskLevel === 'CRITICAL' ? 'CRÍTICO' : 'ALTO';
  const emoji = assessment.riskLevel === 'CRITICAL' ? '🚨' : '⚠️';
  const displayName = assessment.profileName
    ? `${assessment.profileName} (${assessment.instanceName})`
    : assessment.instanceName;
  const reasonsBlock = assessment.reasons.map((r) => `• ${r}`).join('\n');

  return (
    `${emoji} *Alerta Preventivo: Risco de Desconexão (${levelLabel})*\n\n` +
    `📱 Chip: ${displayName}\n` +
    `📉 Risco estimado: ${assessment.riskScore}/100\n` +
    `📊 Hoje: ${assessment.metrics.dailyMsgCount}/${assessment.metrics.dailyLimitToday} msgs | 1h: ${assessment.metrics.hourlyMsgCount}/60 | Saúde: ${assessment.metrics.healthScore}%\n\n` +
    `🔍 *Padrões detectados antes da queda:*\n` +
    `${reasonsBlock}\n\n` +
    `💡 *Ação recomendada:*\n` +
    `${assessment.recommendedAction}`
  );
}

async function notifyAssessmentIfNeeded(
  assessment: ChipPreDisconnectionAssessment
): Promise<boolean> {
  if (assessment.riskLevel !== 'HIGH' && assessment.riskLevel !== 'CRITICAL') {
    return false;
  }

  const canAlert = await claimPreDisconnectAlertCooldown(
    assessment.instanceName,
    assessment.riskLevel
  );
  if (!canAlert) return false;

  const sent = await sendSystemAlert(
    formatPreDisconnectionAlertMessage(assessment),
    { companyId: assessment.companyId }
  );
  if (!sent) {
    await clearPreDisconnectAlertCooldown(assessment.instanceName);
    return false;
  }

  logger.info(
    `[PreDisconnectAlert] Alerta preventivo (${assessment.riskLevel}, ${assessment.riskScore}/100) enviado para chip ${assessment.instanceName}.`
  );
  return true;
}

/**
 * Lista o risco preditivo atual dos chips conectados (para painel de Análise de Desconexões).
 */
export async function listConnectedChipsPreDisconnectionRisks(
  options: {
    companyId?: string | null;
    instanceName?: string;
    now?: Date;
  } = {}
): Promise<ChipPreDisconnectionAssessment[]> {
  const now = options.now ?? new Date();
  const [connectedInstances, dedupedHistory] = await Promise.all([
    prisma.whatsAppInstance.findMany({
      where: {
        status: 'CONNECTED',
        ...(options.companyId ? { companyId: options.companyId } : {}),
        ...(options.instanceName ? { name: options.instanceName } : {}),
      },
      orderBy: { name: 'asc' },
    }),
    fetchRecentDisconnectionSamples(now),
  ]);

  const assessments = await Promise.all(
    connectedInstances.map((inst) =>
      assessConnectedInstance(inst, dedupedHistory, now)
    )
  );

  return assessments.sort((a, b) => b.riskScore - a.riskScore);
}

/**
 * Avalia risco pré-desconexão de um chip específico (ex.: logo após falha de envio).
 */
export async function checkChipPreDisconnectionRisk(
  instanceName: string,
  now: Date = new Date()
): Promise<boolean> {
  try {
    const inst = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
    });
    if (!inst || inst.status !== 'CONNECTED') return false;

    const dedupedHistory = await fetchRecentDisconnectionSamples(now);
    const assessment = await assessConnectedInstance(inst, dedupedHistory, now);
    return await notifyAssessmentIfNeeded(assessment);
  } catch (err: unknown) {
    logger.warn('[PreDisconnectAlert] Erro ao avaliar risco do chip:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

/**
 * Varredura periódica de todos os chips conectados para alertar no WhatsApp antes da queda.
 */
export async function monitorPreDisconnectionRisks(
  now: Date = new Date()
): Promise<number> {
  try {
    const assessments = await listConnectedChipsPreDisconnectionRisks({ now });
    let alertsSent = 0;
    for (const assessment of assessments) {
      if (await notifyAssessmentIfNeeded(assessment)) {
        alertsSent++;
      }
    }
    return alertsSent;
  } catch (err: unknown) {
    logger.error('[PreDisconnectAlert] Erro na varredura preventiva:', {
      error: err instanceof Error ? err.message : String(err),
    });
    return 0;
  }
}
