import type { WarmupCampaign } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { sendSystemAlert } from '../../lib/system-alert';
import { queueWarmupMessage } from '../../lib/warmup-queue';
import { getCurrentShift, type DayShift } from '../../lib/warmup-schedule';
import { reportChipFailure, reportChipSuccess } from '../../lib/chip-router';
import { clearChipUnrepliedPausedAt } from '../../lib/chip-protection-telemetry';

async function rotateTargetPhone(
  campaign: { id: string; targetPhones?: string | null },
  currentPhone: string
): Promise<string> {
  if (!campaign.targetPhones) return currentPhone;
  const phones = campaign.targetPhones
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (phones.length <= 1) return currentPhone;

  const currentIndex = phones.indexOf(currentPhone);
  const nextPhone = phones[(currentIndex + 1) % phones.length];
  await prisma.warmupCampaign.update({
    where: { id: campaign.id },
    data: { targetPhone: nextPhone },
  });
  return nextPhone;
}

async function scheduleBidirectionalNextTurn(params: {
  campaign: WarmupCampaign;
  sourceInstance: string;
  topic: string;
}): Promise<void> {
  const { campaign, sourceInstance, topic } = params;
  const sourceInst = await prisma.whatsAppInstance.findUnique({
    where: { name: sourceInstance },
  });
  if (!sourceInst?.phone || !campaign.targetInstance) return;

  if (sourceInstance === campaign.sourceInstance) {
    await prisma.whatsAppInstance.updateMany({
      where: { name: campaign.targetInstance },
      data: { unrepliedMsgCount: 0 },
    });
    await clearChipUnrepliedPausedAt(campaign.targetInstance);
    await queueWarmupMessage({
      campaignId: campaign.id,
      sourceInstance: campaign.targetInstance,
      targetPhone: sourceInst.phone,
      isFirstMessageOfDay: false,
      currentTopic: topic,
    });
    return;
  }

  await prisma.whatsAppInstance.updateMany({
    where: { name: campaign.sourceInstance },
    data: { unrepliedMsgCount: 0 },
  });
  await clearChipUnrepliedPausedAt(campaign.sourceInstance);
  const nextPhone = await rotateTargetPhone(campaign, campaign.targetPhone);
  await queueWarmupMessage({
    campaignId: campaign.id,
    sourceInstance: campaign.sourceInstance,
    targetPhone: nextPhone,
    isFirstMessageOfDay: false,
    currentTopic: topic,
  });
}

function computeNextWarmupDelay(params: {
  isGroup: boolean;
  nextPhone: string;
  sourceInstance: string;
  logs: Array<{ fromInstance: string }>;
}): { meanDelay: number; stdDevDelay: number } {
  const { isGroup, nextPhone, sourceInstance, logs } = params;
  if (isGroup) {
    logger.info(
      '[Warmup Worker] Campanha em grupo. Agendando próximo envio em ~45min.'
    );
    return { meanDelay: 45 * 60 * 1000, stdDevDelay: 15 * 60 * 1000 };
  }

  const hasReplied = logs.some((l) => l.fromInstance === nextPhone);
  const lastLog = logs[0];
  if (!hasReplied) {
    logger.info(
      `[Warmup Worker] Destinatário ${nextPhone} nunca respondeu. Agendando próximo envio em ~2.5h.`
    );
    return { meanDelay: 2.5 * 60 * 60 * 1000, stdDevDelay: 30 * 60 * 1000 };
  }
  if (lastLog && lastLog.fromInstance === sourceInstance) {
    logger.info(
      `[Warmup Worker] Destinatário ${nextPhone} já respondeu antes, mas a última mensagem foi nossa. Agendando em ~1h.`
    );
    return { meanDelay: 1 * 60 * 60 * 1000, stdDevDelay: 15 * 60 * 1000 };
  }

  logger.info(
    `[Warmup Worker] A última mensagem foi do destinatário ${nextPhone}. Agendando resposta rápida em ~90s.`
  );
  return { meanDelay: 90000, stdDevDelay: 45000 };
}

export async function handlePostSendSuccess({
  campaign,
  sourceInstance,
  targetPhone,
  topic,
  logs,
}: {
  campaign: WarmupCampaign;
  sourceInstance: string;
  targetPhone: string;
  topic: string;
  logs: Array<{ fromInstance: string }>;
}) {
  const campaignId = campaign.id;
  await reportChipSuccess(sourceInstance, 'WARMUP');

  const shiftNow = getCurrentShift(campaign.startHour, campaign.endHour);
  const shiftField: Record<
    DayShift,
    'msgsMorningSent' | 'msgsAfternoonSent' | 'msgsEveningSent'
  > = {
    morning: 'msgsMorningSent',
    afternoon: 'msgsAfternoonSent',
    evening: 'msgsEveningSent',
  };
  const shiftIncrementField = shiftNow ? shiftField[shiftNow] : null;

  await prisma.warmupCampaign.update({
    where: { id: campaignId },
    data: {
      msgsSentToday: { increment: 1 },
      lastMessageAt: new Date(),
      ...(shiftIncrementField
        ? { [shiftIncrementField]: { increment: 1 } }
        : {}),
    },
  });

  if (campaign.targetInstance) {
    await scheduleBidirectionalNextTurn({ campaign, sourceInstance, topic });
    return;
  }

  const nextPhone = await rotateTargetPhone(campaign, targetPhone);
  const { meanDelay, stdDevDelay } = computeNextWarmupDelay({
    isGroup: campaign.isGroup,
    nextPhone,
    sourceInstance,
    logs,
  });

  await queueWarmupMessage(
    {
      campaignId,
      sourceInstance,
      targetPhone: nextPhone,
      isFirstMessageOfDay: false,
      currentTopic: topic,
    },
    meanDelay,
    stdDevDelay
  );
}

export async function handlePostSendFailure({
  campaignId,
  sourceInstance,
  targetPhone,
  lastError,
}: {
  campaignId: string;
  sourceInstance: string;
  targetPhone: string;
  lastError: string;
}) {
  logger.error(
    `[Warmup Worker] Falha no envio para campanha ${campaignId}. Verificando falhas consecutivas...`
  );
  await reportChipFailure(
    sourceInstance,
    lastError
      ? `Falha no aquecimento (${campaignId}): ${lastError}`
      : `Falha na campanha ${campaignId}`
  );

  const recentLogs = await prisma.warmupLog.findMany({
    where: { campaignId },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });

  const consecutiveFailures = recentLogs.filter(
    (l) => l.status === 'FAILED'
  ).length;
  const isChipDisconnection = [
    'connection closed',
    'connection_closed',
    'state":"close',
    'error: connection',
    'session closed',
    'disconnected',
  ].some((s) => lastError.toLowerCase().includes(s));

  if (isChipDisconnection) {
    logger.warn(
      `[Warmup Worker] Chip ${sourceInstance} com sinal de desconexão. Pausando campanha e marcando instância.`
    );
    const campaign = await prisma.warmupCampaign.findUnique({
      where: { id: campaignId },
      select: { id: true },
    });
    await prisma.warmupCampaign.update({
      where: { id: campaignId },
      data: { status: 'PAUSED', restPeriodUntil: null },
    });
    const previous = await prisma.whatsAppInstance.findUnique({
      where: { name: sourceInstance },
      select: { status: true, companyId: true },
    });
    await prisma.whatsAppInstance.updateMany({
      where: { name: sourceInstance },
      data: { status: 'DISCONNECTED' },
    });
    if (previous?.status !== 'DISCONNECTED') {
      const { saveChipDisconnectionAnalysis } =
        await import('../../lib/chip-disconnection-analysis');
      await saveChipDisconnectionAnalysis(sourceInstance);
    }
    await sendSystemAlert(
      `⚠️ *Aquecimento Pausado*\n\n` +
        `📱 Chip: ${sourceInstance}\n` +
        `🔥 Campanha: ${campaign?.id || campaignId}\n` +
        `❌ Motivo: Chip desconectado\n\n` +
        `Reconecte o chip e retome o aquecimento.`,
      { companyId: previous?.companyId }
    );
    return;
  }

  if (consecutiveFailures >= 5) {
    logger.info(
      `[Warmup Worker] Campanha ${campaignId} atingiu ${consecutiveFailures} falhas consecutivas. Pausando automaticamente para evitar loops de envio.`
    );
    const campaign = await prisma.warmupCampaign.findUnique({
      where: { id: campaignId },
      select: { id: true },
    });
    await prisma.warmupCampaign.update({
      where: { id: campaignId },
      data: { status: 'PAUSED', restPeriodUntil: null },
    });
    await sendSystemAlert(
      `⚠️ *Aquecimento Pausado*\n\n` +
        `🔥 Campanha: ${campaign?.id || campaignId}\n` +
        `❌ Motivo: 5+ falhas consecutivas\n\n` +
        `Verifique o chip e retome manualmente.`
    );
    return;
  }

  const retryDelay = 10 * 60 * 1000;
  logger.info(
    `[Warmup Worker] Falha pontual (${consecutiveFailures}/5). Reagendando em 10 min...`
  );
  await queueWarmupMessage(
    { campaignId, sourceInstance, targetPhone },
    retryDelay,
    2 * 60 * 1000
  );
}
