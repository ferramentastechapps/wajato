/**
 * warmup-pool-worker.ts
 * Worker de processamento de aquecimento mútuo (P2P Multi-Number Pool).
 */

import { type ConnectionOptions, Worker, Job } from 'bullmq';
import type { WarmupPool } from '@prisma/client';
import { redisConnection } from '../lib/redis';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { ChatMessage, selectConversationTopic } from '../lib/warmup-ai';
import { queuePoolMessage, WarmupPoolJobData } from '../lib/warmup-pool-queue';
import {
  getRestPeriodDurationMs,
  shouldTakeRestPeriod,
} from '../lib/warmup-schedule';
import {
  recordInstanceHourlyMessage,
  recordInstanceMessage,
  releaseInstanceSlot,
} from '../lib/warmup-rate-limiter';
import { reportChipFailure, reportChipSuccess } from '../lib/chip-router';
import {
  advancePoolCalendarDayIfNeeded,
  preparePoolDispatchContext,
} from './warmup-pool-schedule';
import {
  choosePoolMessageAction,
  executePoolMessageAction,
} from './warmup-pool-actions';

const WARMUP_POOL_QUEUE_NAME = 'warmup-pool-queue';

async function triggerPoolRestIfNeeded(
  pool: WarmupPool,
  poolId: string,
  isFirstMessageOfDay?: boolean
): Promise<boolean> {
  if (!shouldTakeRestPeriod(pool.msgsSentToday) || isFirstMessageOfDay) {
    return false;
  }
  const restDuration = getRestPeriodDurationMs();
  const restUntil = new Date(Date.now() + restDuration);

  logger.info(
    `[Warmup Pool Worker] Iniciando pausa do Pool por ${Math.round(restDuration / 60000)} min`
  );
  await prisma.warmupPool.update({
    where: { id: poolId },
    data: { restPeriodUntil: restUntil },
  });

  await queuePoolMessage({ poolId }, restDuration, restDuration * 0.1);
  return true;
}

async function runLockedPoolDispatch(params: {
  pool: WarmupPool;
  poolId: string;
  finalSender: string;
  finalReceiver: string;
  targetPhone: string;
  isFirstMessageOfDay?: boolean;
}): Promise<void> {
  const {
    pool,
    poolId,
    finalSender,
    finalReceiver,
    targetPhone,
    isFirstMessageOfDay,
  } = params;

  if (await triggerPoolRestIfNeeded(pool, poolId, isFirstMessageOfDay)) {
    return;
  }

  const pairLogs = await prisma.warmupPoolLog.findMany({
    where: {
      poolId,
      OR: [
        { fromInstance: finalSender, toInstance: finalReceiver },
        { fromInstance: finalReceiver, toInstance: finalSender },
      ],
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  const history: ChatMessage[] = [...pairLogs].reverse().map((l) => ({
    role: l.fromInstance === finalSender ? 'model' : 'user',
    parts: [{ text: l.message }],
  }));

  const recentTopics = pairLogs
    .slice(-3)
    .map((l) => l.message.substring(0, 30));
  const topic = selectConversationTopic(recentTopics);
  const outcome = await executePoolMessageAction({
    action: choosePoolMessageAction(),
    finalSender,
    finalReceiver,
    targetPhone,
    history,
    pairLogs,
    topic,
  });

  await prisma.warmupPoolLog.create({
    data: {
      poolId,
      fromInstance: finalSender,
      toInstance: finalReceiver,
      message: outcome.messageText,
      messageType: outcome.messageType,
      status: outcome.status,
      messageId: outcome.sentMessageId,
      delayUsed: Math.round(outcome.typingDelay),
    },
  });

  if (outcome.status === 'SENT') {
    await recordInstanceMessage(finalSender);
    await recordInstanceHourlyMessage(finalSender);
    await reportChipSuccess(finalSender);
    await prisma.warmupPool.update({
      where: { id: poolId },
      data: {
        msgsSentToday: { increment: 1 },
        lastMessageAt: new Date(),
      },
    });
    await queuePoolMessage({
      poolId,
      senderInstance: finalReceiver,
      receiverInstance: finalSender,
      isFirstMessageOfDay: false,
    });
    return;
  }

  await reportChipFailure(finalSender, `Falha no pool ${poolId}`);
  await queuePoolMessage({ poolId }, 300000, 60000);
}

async function handleWarmupPoolJob(jobData: WarmupPoolJobData): Promise<void> {
  const { poolId, senderInstance, receiverInstance, isFirstMessageOfDay } =
    jobData;

  logger.info(`[Warmup Pool Worker] Iniciando job para Pool ${poolId}`);

  const foundPool = await prisma.warmupPool.findUnique({
    where: { id: poolId },
  });
  if (!foundPool || foundPool.status !== 'RUNNING') {
    logger.info(`[Warmup Pool Worker] Pool ${poolId} inativo. Cancelando.`);
    return;
  }

  const pool = await advancePoolCalendarDayIfNeeded(foundPool, poolId);
  const ctx = await preparePoolDispatchContext({
    pool,
    poolId,
    senderInstance,
    receiverInstance,
  });
  if (!ctx) return;

  try {
    await runLockedPoolDispatch({
      pool,
      poolId,
      finalSender: ctx.finalSender,
      finalReceiver: ctx.finalReceiver,
      targetPhone: ctx.targetPhone,
      isFirstMessageOfDay,
    });
  } finally {
    await releaseInstanceSlot(ctx.finalSender);
  }
}

export const warmupPoolWorker = new Worker(
  WARMUP_POOL_QUEUE_NAME,
  async (job: Job<WarmupPoolJobData>) => {
    await handleWarmupPoolJob(job.data);
  },
  {
    connection: redisConnection as unknown as ConnectionOptions,
    concurrency: 5,
    lockDuration: 120000,
  }
);

warmupPoolWorker.on('completed', (job) =>
  logger.info(`[Pool Worker] Job ${job.id} finalizado.`)
);
warmupPoolWorker.on('failed', (job, err) =>
  logger.error(`[Pool Worker] Job ${job?.id} falhou: ${err.message}`)
);
