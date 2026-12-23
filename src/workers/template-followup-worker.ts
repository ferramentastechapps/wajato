/**
 * template-followup-worker.ts
 * Worker BullMQ que envia o follow-up pós-template na janela 18h-20h BRT
 * caso o cliente não tenha respondido após o envio do template.
 */
import { DelayedError, Job, Worker } from 'bullmq';
import { logger } from '../lib/logger';
import { redisConfiguration } from '../lib/redis';
import {
  processTemplateDownloadCheck,
  type TemplateDownloadCheckJobData,
} from '../lib/template-followup';
import {
  TEMPLATE_FOLLOWUP_QUEUE_NAME,
  reserveNextTemplateFollowupDaySlotMs,
  reserveNextTemplateFollowupSlotMs,
} from '../lib/template-followup-queue';
import { TRIAL_FEEDBACK_MIN_DELAY_MS } from '../lib/trial-feedback-schedule';

const templateFollowUpWorker = new Worker<TemplateDownloadCheckJobData>(
  TEMPLATE_FOLLOWUP_QUEUE_NAME,
  async (job: Job<TemplateDownloadCheckJobData>, token?: string) => {
    const result = await processTemplateDownloadCheck(job.data);
    if (result.status === 'outside_window') {
      const nextSlotMs = await reserveNextTemplateFollowupSlotMs(new Date());
      logger.info(
        '[TemplateFollowUpWorker] Fora da janela 18h-20h BRT — reagendando para próximo horário permitido',
        {
          phone: job.data.phone,
          scheduledFor: new Date(nextSlotMs).toISOString(),
        }
      );
      await job.moveToDelayed(nextSlotMs, token);
      throw new DelayedError();
    }

    if (result.status === 'retry_next_day') {
      const nextSlotMs = await reserveNextTemplateFollowupDaySlotMs(new Date());
      logger.info(
        '[TemplateFollowUpWorker] Instância offline — reagendando para 18h do próximo dia',
        {
          phone: job.data.phone,
          instanceName: job.data.instanceName,
          scheduledFor: new Date(nextSlotMs).toISOString(),
        }
      );
      await job.moveToDelayed(nextSlotMs, token);
      throw new DelayedError();
    }

    if (result.status === 'skipped') {
      logger.info('[TemplateFollowUpWorker] Follow-up pós-template ignorado', {
        phone: job.data.phone,
        reason: result.reason,
      });
    }
  },
  {
    connection: redisConfiguration,
    concurrency: 1,
    limiter: {
      max: 1,
      duration: TRIAL_FEEDBACK_MIN_DELAY_MS,
    },
  }
);

templateFollowUpWorker.on('failed', (job, err) => {
  logger.error('[TemplateFollowUpWorker] Falha no job pós-template', {
    jobId: job?.id,
    phone: job?.data?.phone,
    error: err.message,
  });
});

templateFollowUpWorker.on('error', (err) => {
  logger.error('[TemplateFollowUpWorker] Erro no worker pós-template', err);
});

export { templateFollowUpWorker };
