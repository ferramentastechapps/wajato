import { prisma } from './prisma';
import { logger } from './logger';
import { getInstanceDailyCount } from './warmup-rate-limiter';

const BRT_OFFSET_MS = 3 * 60 * 60 * 1000;
const DEDUPE_WINDOW_MS = 5 * 60 * 1000;

function startOfBrtDay(now: Date): Date {
  const shifted = new Date(now.getTime() - BRT_OFFSET_MS);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() + BRT_OFFSET_MS);
}

function startOfBrtWeek(now: Date): Date {
  const dayStart = startOfBrtDay(now);
  const shifted = new Date(dayStart.getTime() - BRT_OFFSET_MS);
  const daysSinceMonday = (shifted.getUTCDay() + 6) % 7;
  shifted.setUTCDate(shifted.getUTCDate() - daysSinceMonday);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() + BRT_OFFSET_MS);
}

async function hasRecentDisconnectionAnalysis(
  instanceName: string,
  now: Date
): Promise<boolean> {
  if (typeof prisma.chipDisconnectionAnalysis?.findFirst !== 'function') {
    return false;
  }
  const existing = await prisma.chipDisconnectionAnalysis.findFirst({
    where: {
      instanceName,
      disconnectedAt: { gte: new Date(now.getTime() - DEDUPE_WINDOW_MS) },
    },
    select: { id: true },
  });
  return Boolean(existing);
}

function computeAverageIntervalSeconds(sendTimes: Date[]): number | null {
  if (sendTimes.length < 2) return null;
  const sorted = [...sendTimes].sort((a, b) => a.getTime() - b.getTime());
  const intervals: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const seconds = (sorted[i].getTime() - sorted[i - 1].getTime()) / 1000;
    if (seconds > 0) intervals.push(seconds);
  }
  if (intervals.length === 0) return null;
  return intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
}

function buildRecommendations(params: {
  messagesSentToday: number;
  dailyLimitToday: number;
  averageSendIntervalSeconds: number | null;
  proxy: string | null;
  warmupStage: string;
  allowCampaigns: boolean;
  healthScore: number;
  unrepliedMsgCount: number;
  maxUnrepliedLimit: number;
}): string[] {
  const recommendations: string[] = [];
  if (params.messagesSentToday >= params.dailyLimitToday * 0.8) {
    recommendations.push(
      `Reduzir o volume diário em cerca de 20%; o chip chegou a ${params.messagesSentToday} mensagens do limite configurado de ${params.dailyLimitToday}.`
    );
  }
  if (
    params.averageSendIntervalSeconds !== null &&
    params.averageSendIntervalSeconds < 45
  ) {
    recommendations.push(
      `Aumentar os intervalos entre mensagens; a média observada foi ${Math.round(params.averageSendIntervalSeconds)} segundos.`
    );
  }
  if (!params.proxy) {
    recommendations.push(
      'Nenhum proxy está registrado para este chip; validar conectividade e configurar um proxy dedicado estável quando aplicável.'
    );
  } else {
    recommendations.push(
      'Manter monitoramento do proxy registrado e verificar latência, estabilidade e trocas recentes no momento da queda.'
    );
  }
  if (params.warmupStage !== 'MATURED' || params.allowCampaigns) {
    recommendations.push(
      'Restringir campanhas enquanto o aquecimento não estiver completo e aplicar os limites por etapa antes de retomar os disparos.'
    );
  }
  if (params.healthScore < 70) {
    recommendations.push(
      `Pausar novos disparos e revisar a saúde do chip (${params.healthScore}/100) antes da próxima sessão.`
    );
  }
  if (params.unrepliedMsgCount >= params.maxUnrepliedLimit * 0.8) {
    recommendations.push(
      'Revisar conversas sem resposta e reduzir volume para evitar bloqueios por baixa interação.'
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Manter o volume atual, intervalos naturais, pausas entre lotes e monitoramento contínuo do chip.'
    );
  }
  return recommendations;
}

async function collectSendMetrics(
  instanceName: string,
  dayStart: Date,
  weekStart: Date
): Promise<{
  logMessagesSentToday: number;
  logMessagesSentWeek: number;
  averageSendIntervalSeconds: number | null;
}> {
  const [campaignLogs, warmupLogs, poolLogs] = await Promise.all([
    prisma.messageLog.findMany({
      where: {
        OR: [
          { instanceName, sentAt: { gte: weekStart } },
          { hookInstanceName: instanceName, hookSentAt: { gte: weekStart } },
        ],
      },
      select: {
        instanceName: true,
        sentAt: true,
        hookInstanceName: true,
        hookSentAt: true,
      },
    }),
    prisma.warmupLog.findMany({
      where: {
        fromInstance: instanceName,
        status: 'SENT',
        createdAt: { gte: weekStart },
      },
      select: { createdAt: true },
    }),
    typeof prisma.warmupPoolLog?.findMany === 'function'
      ? prisma.warmupPoolLog.findMany({
          where: {
            fromInstance: instanceName,
            status: 'SENT',
            createdAt: { gte: weekStart },
          },
          select: { createdAt: true },
        })
      : Promise.resolve([]),
  ]);

  let logMessagesSentToday = 0;
  let logMessagesSentWeek = 0;
  const sendTimes: Date[] = [];

  for (const log of campaignLogs) {
    if (log.instanceName === instanceName && log.sentAt) {
      logMessagesSentWeek++;
      if (log.sentAt >= dayStart) logMessagesSentToday++;
      sendTimes.push(log.sentAt);
    }
    if (log.hookInstanceName === instanceName && log.hookSentAt) {
      logMessagesSentWeek++;
      if (log.hookSentAt >= dayStart) logMessagesSentToday++;
      sendTimes.push(log.hookSentAt);
    }
  }
  for (const log of [...warmupLogs, ...poolLogs]) {
    logMessagesSentWeek++;
    if (log.createdAt >= dayStart) logMessagesSentToday++;
    sendTimes.push(log.createdAt);
  }

  return {
    logMessagesSentToday,
    logMessagesSentWeek,
    averageSendIntervalSeconds: computeAverageIntervalSeconds(sendTimes),
  };
}

export async function saveChipDisconnectionAnalysis(
  instanceName: string
): Promise<void> {
  try {
    const now = new Date();
    if (await hasRecentDisconnectionAnalysis(instanceName, now)) return;

    const instance = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
    });
    if (!instance) return;

    const [metrics, redisDailyCount] = await Promise.all([
      collectSendMetrics(instanceName, startOfBrtDay(now), startOfBrtWeek(now)),
      getInstanceDailyCount(instanceName, now).catch(() => 0),
    ]);

    const messagesSentToday = Math.max(
      metrics.logMessagesSentToday,
      instance.dailyMsgCount,
      redisDailyCount
    );
    const messagesSentWeek = Math.max(
      metrics.logMessagesSentWeek,
      messagesSentToday
    );
    const recommendations = buildRecommendations({
      messagesSentToday,
      dailyLimitToday: instance.dailyLimitToday,
      averageSendIntervalSeconds: metrics.averageSendIntervalSeconds,
      proxy: instance.proxy,
      warmupStage: instance.warmupStage,
      allowCampaigns: instance.allowCampaigns,
      healthScore: instance.healthScore,
      unrepliedMsgCount: instance.unrepliedMsgCount,
      maxUnrepliedLimit: instance.maxUnrepliedLimit,
    });

    const formattedBrt = now.toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const intervalText =
      metrics.averageSendIntervalSeconds === null
        ? 'Sem intervalo calculado entre envios.'
        : `Média observada de ${Math.round(metrics.averageSendIntervalSeconds)}s entre mensagens.`;
    const analysis =
      `Chip ${instanceName} desconectado em ${formattedBrt} (BRT). ` +
      `${messagesSentToday} mensagens no dia (limite ${instance.dailyLimitToday}) e ${messagesSentWeek} na semana. ` +
      `${intervalText} ` +
      `${instance.proxy ? 'Proxy registrado no momento da queda.' : 'Sem proxy registrado.'}`;

    await prisma.chipDisconnectionAnalysis.create({
      data: {
        instanceName,
        disconnectedAt: now,
        messagesSentToday,
        messagesSentWeek,
        proxy: instance.proxy,
        averageSendIntervalSeconds: metrics.averageSendIntervalSeconds,
        healthScore: instance.healthScore,
        dailyLimit: instance.dailyLimitToday,
        analysis,
        recommendations,
      },
    });
  } catch (error) {
    logger.error(
      `[ChipDisconnectionAnalysis] Falha ao analisar ${instanceName}:`,
      error instanceof Error ? error : { error: String(error) }
    );
  }
}
