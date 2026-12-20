import { ConnectionOptions, Queue } from 'bullmq';
import { redisConnection } from './redis';
import { logger } from './logger';
import { expandBrazilianPhoneVariants } from './chat-phone';
import {
  TEMPLATE_FOLLOWUP_DELAY_MS,
  recordInboundForTemplateFollowup,
  type TemplateDownloadCheckJobData,
} from './template-followup';

export const TEMPLATE_FOLLOWUP_QUEUE_NAME = 'template-followup-queue';

let cachedQueue: Queue<TemplateDownloadCheckJobData> | null = null;

function isRealDisconnectedRedisInTest(): boolean {
  if (process.env.VITEST !== 'true') return false;
  const status = (redisConnection as { status?: unknown }).status;
  return typeof status === 'string' && status !== 'ready';
}

export function getTemplateFollowUpQueue(): Queue<TemplateDownloadCheckJobData> {
  if (!cachedQueue) {
    cachedQueue = new Queue<TemplateDownloadCheckJobData>(
      TEMPLATE_FOLLOWUP_QUEUE_NAME,
      {
        connection: redisConnection as unknown as ConnectionOptions,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 10_000,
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
  return `template-followup-${phone.replace(/\D/g, '')}`;
}

/**
 * Agenda a verificação de 5 minutos após o envio de um template:
 * se o contato não responder até lá, o agente pergunta se conseguiu baixar.
 */
export async function queueTemplateDownloadCheck(
  data: TemplateDownloadCheckJobData,
  delayMs: number = TEMPLATE_FOLLOWUP_DELAY_MS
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

    const jobId = buildJobId(cleanPhone);
    await queue.add(
      'check-template-download',
      { ...data, phone: cleanPhone },
      { jobId, delay: delayMs }
    );

    logger.info('[TemplateFollowUp] ⏰ Check de 5min pós-template agendado', {
      phone: cleanPhone,
      instanceName: data.instanceName,
      delayMs,
    });
  } catch (err: unknown) {
    logger.warn('[TemplateFollowUp] Falha ao agendar check pós-template', {
      phone: cleanPhone,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Cancela o check de 5 minutos quando o cliente envia mensagem ou há interação manual.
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
