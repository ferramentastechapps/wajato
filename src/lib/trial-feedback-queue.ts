import { ConnectionOptions, Queue } from 'bullmq';
import { logger } from './logger';
import { redisConnection } from './redis';
import {
  TRIAL_FEEDBACK_INITIAL_JITTER_MAX_MS,
  computeNextFeedbackSlotTimestamp,
  getBrtDateKey,
  getEarliestTrialFeedbackTimeMs,
  getNextFeedbackWindowStartMs,
  pickFeedbackSpacingMs,
} from './trial-feedback-schedule';

export const TRIAL_FEEDBACK_QUEUE_NAME = 'trial-feedback-queue';
const NEXT_SLOT_REDIS_KEY_PREFIX = 'wajato:trial-feedback:next-slot-ms:';
const NEXT_SLOT_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface TrialFeedbackJobData {
  subscriptionId: string;
  phone: string;
}

export const trialFeedbackQueue = new Queue<TrialFeedbackJobData>(
  TRIAL_FEEDBACK_QUEUE_NAME,
  {
    connection: redisConnection as unknown as ConnectionOptions,
    defaultJobOptions: {
      attempts: 5,
      backoff: {
        type: 'exponential',
        delay: 15_000,
      },
      removeOnComplete: { count: 200 },
      removeOnFail: { count: 200 },
    },
  }
);

const inMemoryLastSlotByDay = new Map<string, number>();
let slotReservationChain: Promise<unknown> = Promise.resolve();

async function readPreviousSlotMs(dayKey: string): Promise<number | null> {
  const memSlot = inMemoryLastSlotByDay.get(dayKey) ?? null;
  try {
    const raw = await redisConnection.get(
      `${NEXT_SLOT_REDIS_KEY_PREFIX}${dayKey}`
    );
    if (!raw) return memSlot;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : memSlot;
  } catch {
    return memSlot;
  }
}

async function writeNextSlotMs(dayKey: string, slotMs: number): Promise<void> {
  inMemoryLastSlotByDay.set(dayKey, slotMs);
  try {
    await redisConnection.set(
      `${NEXT_SLOT_REDIS_KEY_PREFIX}${dayKey}`,
      String(slotMs),
      'EX',
      NEXT_SLOT_TTL_SECONDS
    );
  } catch {
    // Fallback em memória já atualizado acima
  }
}

/**
 * Reserva o próximo horário disponível na fila (18h-20h BRT com espaçamento anti-rajada),
 * isolado por dia BRT para que agendamentos do dia seguinte não empurrem os de hoje.
 */
export async function reserveNextTrialFeedbackSlotMs(
  anchorDate: Date = new Date(),
  randomFn: () => number = Math.random
): Promise<number> {
  const run = async () => {
    const windowStartMs = getNextFeedbackWindowStartMs(anchorDate);
    const initialDayKey = getBrtDateKey(new Date(windowStartMs));
    const prevSlotMs = await readPreviousSlotMs(initialDayKey);
    const spacingMs = pickFeedbackSpacingMs(randomFn);
    const initialJitterMs = Math.round(
      5_000 + randomFn() * TRIAL_FEEDBACK_INITIAL_JITTER_MAX_MS
    );
    let nextSlotMs = computeNextFeedbackSlotTimestamp({
      nowMs: anchorDate.getTime(),
      previousSlotMs: prevSlotMs,
      spacingMs,
      initialJitterMs,
    });

    const finalDayKey = getBrtDateKey(new Date(nextSlotMs));
    if (finalDayKey !== initialDayKey) {
      const nextDayPrev = await readPreviousSlotMs(finalDayKey);
      nextSlotMs = computeNextFeedbackSlotTimestamp({
        nowMs: nextSlotMs,
        previousSlotMs: nextDayPrev,
        spacingMs,
        initialJitterMs,
      });
    }

    await writeNextSlotMs(finalDayKey, nextSlotMs);
    return nextSlotMs;
  };

  const nextPromise = slotReservationChain.then(run, run);
  slotReservationChain = nextPromise.catch(() => undefined);
  return nextPromise;
}

/**
 * Adiciona o envio de feedback pós-teste na fila BullMQ, evitando duplicatas pelo ID da assinatura.
 */
export async function queueTrialFeedbackJob(
  data: TrialFeedbackJobData,
  now: Date = new Date(),
  expiresAt?: Date
): Promise<{ queued: boolean; delayMs: number }> {
  const jobId = `trial-feedback-${data.subscriptionId}`;
  const existingJob = await trialFeedbackQueue.getJob(jobId);
  if (existingJob) {
    return { queued: false, delayMs: 0 };
  }

  const anchorMs = expiresAt
    ? Math.max(now.getTime(), getEarliestTrialFeedbackTimeMs(expiresAt))
    : now.getTime();
  const slotMs = await reserveNextTrialFeedbackSlotMs(new Date(anchorMs));
  const delayMs = Math.max(0, slotMs - now.getTime());

  await trialFeedbackQueue.add('send-trial-feedback', data, {
    jobId,
    delay: delayMs,
  });

  logger.info('[TrialFeedbackQueue] Feedback pós-teste enfileirado', {
    subscriptionId: data.subscriptionId,
    phone: data.phone,
    delayMinutes: Math.round(delayMs / 60_000),
    scheduledFor: new Date(now.getTime() + delayMs).toISOString(),
  });

  return { queued: true, delayMs };
}
