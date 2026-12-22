/**
 * warmup-worker.ts
 * Worker de processamento de aquecimento profissional.
 */

import { type ConnectionOptions, Worker, Job } from 'bullmq';
import type { WarmupCampaign } from '@prisma/client';
import { redisConnection } from '../lib/redis';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { selectConversationTopic, type ChatMessage } from '../lib/warmup-ai';
import { queueWarmupMessage, type WarmupJobData } from '../lib/warmup-queue';
import {
  getRestPeriodDurationMs,
  shouldTakeRestPeriod,
} from '../lib/warmup-schedule';
import {
  acquireInstanceSlot,
  releaseInstanceSlot,
} from '../lib/warmup-rate-limiter';
import {
  buildWarmupPersonaContext,
  chooseCampaignMessageAction,
} from './warmup/warmup-persona';
import {
  checkPreSendGates,
  rolloverCampaignDayIfNeeded,
} from './warmup/warmup-rollover';
import { executeWarmupAction } from './warmup/warmup-action-executor';
import {
  handlePostSendFailure,
  handlePostSendSuccess,
} from './warmup/warmup-post-send';

const WARMUP_QUEUE_NAME = 'warmup-queue';

async function scheduleBidirectionalPartnerIfNeeded(params: {
  campaign: WarmupCampaign;
  sourceInstance: string;
  logs: Array<{ status: string; fromInstance: string }>;
  isFirstMessageOfDay: boolean | undefined;
  topic: string;
}): Promise<boolean> {
  const { campaign, sourceInstance, logs, isFirstMessageOfDay, topic } = params;
  const lastSentLog = logs.find((l) => l.status === 'SENT');
  if (
    !campaign.targetInstance ||
    !lastSentLog ||
    lastSentLog.fromInstance !== sourceInstance ||
    isFirstMessageOfDay
  ) {
    return false;
  }

  const partnerInstance =
    sourceInstance === campaign.sourceInstance
      ? campaign.targetInstance
      : campaign.sourceInstance;
  const partnerDb = await prisma.whatsAppInstance.findUnique({
    where: { name: partnerInstance },
  });
  const myDb = await prisma.whatsAppInstance.findUnique({
    where: { name: sourceInstance },
  });

  if (!partnerDb?.phone || !myDb?.phone) return false;

  logger.info(
    `[Warmup Worker] Bidirecional: Última mensagem foi de ${sourceInstance}. Agendando resposta da parceira ${partnerInstance}.`
  );
  await queueWarmupMessage(
    {
      campaignId: campaign.id,
      sourceInstance: partnerInstance,
      targetPhone: myDb.phone,
      isFirstMessageOfDay: false,
      currentTopic: topic,
    },
    60000,
    20000
  );
  return true;
}

async function triggerWarmupRestIfNeeded(params: {
  campaign: WarmupCampaign;
  campaignId: string;
  sourceInstance: string;
  targetPhone: string;
  isFirstMessageOfDay?: boolean;
}): Promise<boolean> {
  const {
    campaign,
    campaignId,
    sourceInstance,
    targetPhone,
    isFirstMessageOfDay,
  } = params;
  if (!shouldTakeRestPeriod(campaign.msgsSentToday) || isFirstMessageOfDay) {
    return false;
  }

  const restDuration = getRestPeriodDurationMs();
  logger.info(
    `[Warmup Worker] Iniciando rest period de ${Math.round(restDuration / 60000)} min para campanha ${campaignId}`
  );
  await prisma.warmupCampaign.update({
    where: { id: campaignId },
    data: { restPeriodUntil: new Date(Date.now() + restDuration) },
  });
  await queueWarmupMessage(
    { campaignId, sourceInstance, targetPhone, isRestPeriodEnd: true },
    restDuration,
    restDuration * 0.15
  );
  return true;
}

async function runLockedWarmupExecution(params: {
  campaign: WarmupCampaign;
  campaignId: string;
  sourceInstance: string;
  targetPhone: string;
  isFirstMessageOfDay?: boolean;
  currentTopic?: string;
}): Promise<void> {
  const {
    campaign,
    campaignId,
    sourceInstance,
    targetPhone,
    isFirstMessageOfDay,
    currentTopic,
  } = params;

  if (
    await triggerWarmupRestIfNeeded({
      campaign,
      campaignId,
      sourceInstance,
      targetPhone,
      isFirstMessageOfDay,
    })
  ) {
    return;
  }

  const logs = await prisma.warmupLog.findMany({
    where: { campaignId },
    orderBy: { createdAt: 'desc' },
    take: 12,
  });

  const recentTopics = logs.slice(0, 3).map((l) => l.message.substring(0, 30));
  const topic =
    currentTopic ||
    selectConversationTopic(
      recentTopics,
      `campaign:${campaignId}`,
      campaign.customContext || campaign.name || undefined
    );

  if (
    await scheduleBidirectionalPartnerIfNeeded({
      campaign,
      sourceInstance,
      logs,
      isFirstMessageOfDay,
      topic,
    })
  ) {
    return;
  }

  const history: ChatMessage[] = [...logs].reverse().map((log) => ({
    role: log.fromInstance === sourceInstance ? 'model' : 'user',
    parts: [{ text: log.message }],
  }));

  const action = chooseCampaignMessageAction(campaign);
  const { personaContext, isNamoro } = buildWarmupPersonaContext(
    campaign,
    sourceInstance,
    topic
  );

  logger.info(
    `[Warmup Worker] Ação escolhida: ${action} para campanha ${campaignId}`
  );

  const res = await executeWarmupAction(action, {
    campaign,
    sourceInstance,
    targetPhone,
    personaContext,
    history,
    topic,
    isNamoro,
    logs,
  });

  await prisma.warmupLog.create({
    data: {
      campaignId,
      fromInstance: sourceInstance,
      toPhone: action === 'STATUS' ? 'STATUS' : targetPhone,
      message: res.messageText,
      messageType: res.messageType,
      status: res.status,
      messageId: res.sentMessageId,
      delayUsed: Math.round(res.typingDelay),
    },
  });

  if (res.status === 'SENT') {
    await handlePostSendSuccess({
      campaign,
      sourceInstance,
      targetPhone,
      topic,
      logs,
    });
  } else {
    await handlePostSendFailure({
      campaignId,
      sourceInstance,
      targetPhone,
      lastError: res.lastError,
    });
  }
}

async function handleWarmupJob(jobData: WarmupJobData): Promise<void> {
  const { campaignId, isFirstMessageOfDay, currentTopic } = jobData;

  const initialCampaign = await prisma.warmupCampaign.findUnique({
    where: { id: campaignId },
  });

  if (!initialCampaign || initialCampaign.status !== 'RUNNING') {
    logger.info(`[Warmup Worker] Campanha ${campaignId} inativa. Ignorando.`);
    return;
  }

  const campaign = await rolloverCampaignDayIfNeeded(initialCampaign);
  const sourceInstance = jobData.sourceInstance || campaign.sourceInstance;
  const targetPhone = jobData.targetPhone || campaign.targetPhone;

  logger.info(
    `[Warmup Worker] Job recebido | Campanha: ${campaignId} | Instância: ${sourceInstance} | Destinatário: ${targetPhone}`
  );

  if (await checkPreSendGates(campaign, sourceInstance, targetPhone)) return;

  if (!(await acquireInstanceSlot(sourceInstance))) {
    logger.info(
      `[Warmup Worker] Instância ${sourceInstance} ocupada. Reagendando em 30-90s.`
    );
    await queueWarmupMessage(
      { campaignId, sourceInstance, targetPhone },
      60000,
      30000
    );
    return;
  }

  try {
    await runLockedWarmupExecution({
      campaign,
      campaignId,
      sourceInstance,
      targetPhone,
      isFirstMessageOfDay,
      currentTopic,
    });
  } finally {
    await releaseInstanceSlot(sourceInstance);
  }
}

export const warmupWorker = new Worker(
  WARMUP_QUEUE_NAME,
  async (job: Job<WarmupJobData>) => {
    await handleWarmupJob(job.data);
  },
  {
    connection: redisConnection as unknown as ConnectionOptions,
    concurrency: 5,
    lockDuration: 120000,
  }
);

warmupWorker.on('completed', (job) => {
  logger.info(`[Warmup Worker] ✅ Job ${job.id} concluído.`);
});

warmupWorker.on('failed', (job, err) => {
  logger.error(`[Warmup Worker] ❌ Job ${job?.id} falhou: ${err.message}`);
});

warmupWorker.on('error', (err: unknown) => {
  const errMsg = err instanceof Error ? err.message : String(err);
  logger.error(
    '[Warmup Worker] ⚠️ Erro fatal no Worker:',
    err instanceof Error ? err : { error: errMsg }
  );
  if (errMsg.includes('READONLY')) {
    logger.error(
      '[Warmup Worker] ⚠️ Redis em modo READONLY (replica). O worker vai aguardar reconexão automática.'
    );
  }
});
