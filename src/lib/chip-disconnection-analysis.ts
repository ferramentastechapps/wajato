import { prisma } from './prisma';
import { logger } from './logger';

const BRT_OFFSET_MS = 3 * 60 * 60 * 1000;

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

export async function saveChipDisconnectionAnalysis(instanceName: string): Promise<void> {
  try {
    const now = new Date();
    const dayStart = startOfBrtDay(now);
    const weekStart = startOfBrtWeek(now);

    const instance = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
    });
    if (!instance) return;

    const [campaignLogs, warmupLogs] = await Promise.all([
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
    ]);

    let messagesSentToday = 0;
    let messagesSentWeek = 0;
    const sendTimes: Date[] = [];

    for (const log of campaignLogs) {
      if (log.instanceName === instanceName && log.sentAt) {
        messagesSentWeek++;
        if (log.sentAt >= dayStart) messagesSentToday++;
        sendTimes.push(log.sentAt);
      }
      if (log.hookInstanceName === instanceName && log.hookSentAt) {
        messagesSentWeek++;
        if (log.hookSentAt >= dayStart) messagesSentToday++;
        sendTimes.push(log.hookSentAt);
      }
    }
    for (const log of warmupLogs) {
      messagesSentWeek++;
      if (log.createdAt >= dayStart) messagesSentToday++;
      sendTimes.push(log.createdAt);
    }

    sendTimes.sort((a, b) => a.getTime() - b.getTime());
    const intervals: number[] = [];
    for (let i = 1; i < sendTimes.length; i++) {
      const seconds = (sendTimes[i].getTime() - sendTimes[i - 1].getTime()) / 1000;
      if (seconds > 0) intervals.push(seconds);
    }
    const averageSendIntervalSeconds =
      intervals.length > 0
        ? intervals.reduce((sum, value) => sum + value, 0) / intervals.length
        : null;

    const recommendations: string[] = [];
    if (messagesSentToday >= instance.dailyLimitToday * 0.8) {
      recommendations.push(
        `Reduzir o volume diário em cerca de 20%; o chip chegou a ${messagesSentToday} mensagens do limite configurado de ${instance.dailyLimitToday}.`
      );
    }
    if (
      averageSendIntervalSeconds !== null &&
      averageSendIntervalSeconds < 45
    ) {
      recommendations.push(
        `Aumentar os intervalos entre mensagens; a média observada foi ${Math.round(averageSendIntervalSeconds)} segundos.`
      );
    }
    if (!instance.proxy) {
      recommendations.push(
        'Nenhum proxy está registrado para este chip; validar conectividade e configurar um proxy dedicado estável quando aplicável.'
      );
    } else {
      recommendations.push(
        'Manter monitoramento do proxy registrado e verificar latência, estabilidade e trocas recentes no momento da queda.'
      );
    }
    if (instance.warmupStage !== 'MATURED' || instance.allowCampaigns) {
      recommendations.push(
        'Restringir campanhas enquanto o aquecimento não estiver completo e aplicar os limites por etapa antes de retomar os disparos.'
      );
    }
    if (instance.healthScore < 70) {
      recommendations.push(
        `Pausar novos disparos e revisar a saúde do chip (${instance.healthScore}/100) antes da próxima sessão.`
      );
    }
    if (instance.unrepliedMsgCount >= instance.maxUnrepliedLimit * 0.8) {
      recommendations.push(
        'Revisar conversas sem resposta e reduzir volume para evitar bloqueios por baixa interação.'
      );
    }
    if (recommendations.length === 0) {
      recommendations.push(
        'Manter o volume atual, intervalos naturais, pausas entre lotes e monitoramento contínuo do chip.'
      );
    }

    const analysis =
      `Chip ${instanceName} desconectado às ${now.toISOString()}. ` +
      `${messagesSentToday} mensagens no dia e ${messagesSentWeek} na semana. ` +
      `${averageSendIntervalSeconds === null ? 'Não há dados suficientes para calcular a média entre envios.' : `Média observada de ${Math.round(averageSendIntervalSeconds)} segundos entre mensagens.`} ` +
      `${instance.proxy ? 'Proxy registrado no momento da análise.' : 'Nenhum proxy registrado.'}`;

    await prisma.chipDisconnectionAnalysis.create({
      data: {
        instanceName,
        disconnectedAt: now,
        messagesSentToday,
        messagesSentWeek,
        proxy: instance.proxy,
        averageSendIntervalSeconds,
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
