import { ConnectionOptions, Queue } from 'bullmq';
import { redisConnection } from './redis';
import { logger } from './logger';
import { expandBrazilianPhoneVariants } from './chat-phone';
import {
  computeTemplateFollowupAnchorMs,
  recordInboundForTemplateFollowup,
  type TemplateDownloadCheckJobData,
} from './template-followup';
import {
  TRIAL_FEEDBACK_INITIAL_JITTER_MAX_MS,
  computeNextFeedbackSlotTimestamp,
  getNextDayFeedbackWindowStartMs,
  pickFeedbackSpacingMs,
} from './trial-feedback-schedule';

export const TEMPLATE_FOLLOWUP_QUEUE_NAME = 'template-followup-18h-queue';
const NEXT_SLOT_REDIS_KEY = 'wajato:template-followup-18h:next-slot-ms';
const NEXT_SLOT_TTL_SECONDS = 7 * 24 * 60 * 60;

let cachedQueue: Queue<TemplateDownloadCheckJobData> | null = null;
let inMemoryLastSlotMs: number | null = null;
let slotReservationChain: Promise<unknown> = Promise.resolve();

function isRealDisconnectedRedisInTest(): boolean {
  if (process.env.VITEST !== 'true') return false;
  const conn = redisConnection as {
    status?: unknown;
    defineCommand?: unknown;
  };
  return conn.status !== 'ready' || typeof conn.defineCommand !== 'function';
}

export function getTemplateFollowUpQueue(): Queue<TemplateDownloadCheckJobData> {
  if (!cachedQueue) {
    cachedQueue = new Queue<TemplateDownloadCheckJobData>(
      TEMPLATE_FOLLOWUP_QUEUE_NAME,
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
  }
  return cachedQueue;
}

function buildJobId(phone: string): string {
  return `template-followup-18h-${phone.replace(/\D/g, '')}`;
}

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
 * Reserva o próximo horário disponível na janela 18h-20h BRT com espaçamento anti-rajada.
 */
export async function reserveNextTemplateFollowupSlotMs(
  anchorDate: Date = new Date(),
  randomFn: () => number = Math.random
): Promise<number> {
  const run = async () => {
    const prevSlotMs = await readPreviousSlotMs();
    const spacingMs = pickFeedbackSpacingMs(randomFn);
    const initialJitterMs = Math.round(
      5_000 + randomFn() * TRIAL_FEEDBACK_INITIAL_JITTER_MAX_MS
    );
    const nextSlotMs = computeNextFeedbackSlotTimestamp({
      nowMs: anchorDate.getTime(),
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

export async function reserveNextTemplateFollowupDaySlotMs(
  anchorDate: Date = new Date(),
  randomFn: () => number = Math.random
): Promise<number> {
  const run = async () => {
    const prevSlotMs = await readPreviousSlotMs();
    const startMs = getNextDayFeedbackWindowStartMs(anchorDate);
    const spacingMs = pickFeedbackSpacingMs(randomFn);
    const initialJitterMs = Math.round(
      5_000 + randomFn() * TRIAL_FEEDBACK_INITIAL_JITTER_MAX_MS
    );
    const nextSlotMs =
      prevSlotMs !== null && prevSlotMs >= startMs
        ? prevSlotMs + spacingMs
        : startMs + initialJitterMs;
    await writeNextSlotMs(nextSlotMs);
    return nextSlotMs;
  };

  const nextPromise = slotReservationChain.then(run, run);
  slotReservationChain = nextPromise.catch(() => undefined);
  return nextPromise;
}

/**
 * Agenda o follow-up pós-template para depois das 18h BRT:
 * se o contato não responder até lá, envia a mensagem perguntando do Zuxo Player.
 */
export async function queueTemplateDownloadCheck(
  data: TemplateDownloadCheckJobData,
  now: Date = new Date()
): Promise<void> {
  const cleanPhone = data.phone.replace(/\D/g, '');
  if (cleanPhone.length < 8 || !data.instanceName) return;
  if (isRealDisconnectedRedisInTest()) return;

  const variants = expandBrazilianPhoneVariants(cleanPhone);
  const targets = variants.length > 0 ? variants : [cleanPhone];

  try {
    const queue = getTemplateFollowUpQueue();
    await Promise.all(
      targets.map(async (v) => {
        const existing = await queue.getJob(buildJobId(v));
        if (existing) {
          await existing.remove().catch(() => {});
        }
      })
    );

    const anchorMs = computeTemplateFollowupAnchorMs(
      data.templateSentAtMs,
      now.getTime()
    );
    const slotMs = await reserveNextTemplateFollowupSlotMs(new Date(anchorMs));
    const delayMs = Math.max(0, slotMs - now.getTime());

    const jobId = buildJobId(cleanPhone);
    await queue.add(
      'check-template-download-18h',
      { ...data, phone: cleanPhone },
      { jobId, delay: delayMs }
    );

    logger.info('[TemplateFollowUp] ⏰ Follow-up pós-template 18h agendado', {
      phone: cleanPhone,
      instanceName: data.instanceName,
      scheduledFor: new Date(now.getTime() + delayMs).toISOString(),
    });
  } catch (err: unknown) {
    logger.warn('[TemplateFollowUp] Falha ao agendar follow-up pós-template', {
      phone: cleanPhone,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Cancela o follow-up pós-template quando o cliente responde ou há interação manual/teste.
 */
export async function cancelTemplateDownloadCheck(
  rawPhone: string,
  options?: { recordInbound?: boolean }
): Promise<void> {
  const cleanPhone = rawPhone.replace(/\D/g, '');
  if (cleanPhone.length < 8) return;
  if (isRealDisconnectedRedisInTest()) return;

  if (options?.recordInbound !== false) {
    await recordInboundForTemplateFollowup(cleanPhone);
  }

  const variants = expandBrazilianPhoneVariants(cleanPhone);
  const targets = variants.length > 0 ? variants : [cleanPhone];
  try {
    const queue = getTemplateFollowUpQueue();
    await Promise.all(
      targets.map(async (v) => {
        const job = await queue.getJob(buildJobId(v));
        if (job) {
          await job.remove().catch(() => {});
        }
      })
    );
  } catch {
    // Falha ao limpar job pendente não afeta fluxo principal; o worker revalida antes de enviar
  }
}
