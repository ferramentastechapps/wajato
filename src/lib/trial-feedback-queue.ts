import { ConnectionOptions, Queue } from 'bullmq';
import { logger } from './logger';
import { redisConnection } from './redis';
import {
  TRIAL_FEEDBACK_INITIAL_JITTER_MAX_MS,
  computeNextFeedbackSlotTimestamp,
  pickFeedbackSpacingMs,
} from './trial-feedback-schedule';

export const TRIAL_FEEDBACK_QUEUE_NAME = 'trial-feedback-queue';
const NEXT_SLOT_REDIS_KEY = 'wajato:trial-feedback:next-slot-ms';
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

let inMemoryLastSlotMs: number | null = null;
let slotReservationChain: Promise<unknown> = Promise.resolve();

async function readPreviousSlotMs(): Promise<number | null> {
  try {
    const raw = await redisConnection.get(NEXT_SLOT_REDIS_KEY);
    if (!raw) return inMemoryLastSlotMs;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : inMemoryLastSlotMs;
  } catch {
    return inMemoryLastSlotMs;
  }
}

async function writeNextSlotMs(slotMs: number): Promise<void> {
  inMemoryLastSlotMs = slotMs;
  try {
    await redisConnection.set(
      NEXT_SLOT_REDIS_KEY,
      String(slotMs),
      'EX',
      NEXT_SLOT_TTL_SECONDS
    );
  } catch {
    // Fallback em memória já atualizado acima
  }
}

/**
 * Reserva o próximo horário disponível na fila (18h-20h BRT com espaçamento anti-rajada).
 */
export async function reserveNextTrialFeedbackSlotMs(
  now: Date = new Date(),
  randomFn: () => number = Math.random
): Promise<number> {
  const run = async () => {
    const prevSlotMs = await readPreviousSlotMs();
    const spacingMs = pickFeedbackSpacingMs(randomFn);
    const initialJitterMs = Math.round(
      5_000 + randomFn() * TRIAL_FEEDBACK_INITIAL_JITTER_MAX_MS
    );
    const nextSlotMs = computeNextFeedbackSlotTimestamp({
      nowMs: now.getTime(),
      previousSlotMs: prevSlotMs,
      spacingMs,
      initialJitterMs,
    });
    await writeNextSlotMs(nextSlotMs);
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
  now: Date = new Date()
): Promise<{ queued: boolean; delayMs: number }> {
  const jobId = `trial-feedback-${data.subscriptionId}`;
  const existingJob = await trialFeedbackQueue.getJob(jobId);
  if (existingJob) {
    return { queued: false, delayMs: 0 };
  }

  const slotMs = await reserveNextTrialFeedbackSlotMs(now);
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
