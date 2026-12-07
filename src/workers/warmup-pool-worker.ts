/**
 * warmup-pool-worker.ts
 * Worker de processamento de aquecimento mútuo (P2P Multi-Number Pool).
 */

import { Worker, Job } from 'bullmq';
import { redisConnection } from '../lib/redis';
import { prisma } from '../lib/prisma';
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

export const warmupPoolWorker = new Worker(
  WARMUP_POOL_QUEUE_NAME,
  async (job: Job<WarmupPoolJobData>) => {
    const { poolId, senderInstance, receiverInstance, isFirstMessageOfDay } =
      job.data;

    console.log(`[Warmup Pool Worker] Iniciando job para Pool ${poolId}`);

    const foundPool = await prisma.warmupPool.findUnique({
      where: { id: poolId },
    });
    if (!foundPool || foundPool.status !== 'RUNNING') {
      console.log(`[Warmup Pool Worker] Pool ${poolId} inativo. Cancelando.`);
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

    const { finalSender, finalReceiver, targetPhone } = ctx;

    try {
      if (shouldTakeRestPeriod(pool.msgsSentToday) && !isFirstMessageOfDay) {
        const restDuration = getRestPeriodDurationMs();
        const restUntil = new Date(Date.now() + restDuration);

        console.log(
          `[Warmup Pool Worker] Iniciando pausa do Pool por ${Math.round(restDuration / 60000)} min`
        );
        await prisma.warmupPool.update({
          where: { id: poolId },
          data: { restPeriodUntil: restUntil },
        });

        await queuePoolMessage({ poolId }, restDuration, restDuration * 0.1);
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
          messageType: outcome.messageType as any,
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
      } else {
        await reportChipFailure(finalSender, `Falha no pool ${poolId}`);
        await queuePoolMessage({ poolId }, 300000, 60000);
      }
    } finally {
      await releaseInstanceSlot(finalSender);
    }
  },
  {
    connection: redisConnection as any,
    concurrency: 5,
    lockDuration: 120000,
  }
);

warmupPoolWorker.on('completed', (job) =>
  console.log(`[Pool Worker] Job ${job.id} finalizado.`)
);
warmupPoolWorker.on('failed', (job, err) =>
  console.error(`[Pool Worker] Job ${job?.id} falhou: ${err.message}`)
);
