/**
 * trial-feedback-worker.ts
 * Worker BullMQ que envia a mensagem de feedback pós-teste em fila espaçada,
 * exclusivamente dentro da janela 18h-20h BRT e pelo chip que gerou/atendeu o lead.
 */
import { DelayedError, Job, Worker } from 'bullmq';
import { logger } from '../lib/logger';
import { redisConfiguration } from '../lib/redis';
import { processTrialFeedbackSubscription } from '../lib/trial-feedback';
import {
  TRIAL_FEEDBACK_QUEUE_NAME,
  type TrialFeedbackJobData,
  reserveNextTrialFeedbackSlotMs,
} from '../lib/trial-feedback-queue';
import { TRIAL_FEEDBACK_MIN_DELAY_MS } from '../lib/trial-feedback-schedule';

const trialFeedbackWorker = new Worker<TrialFeedbackJobData>(
  TRIAL_FEEDBACK_QUEUE_NAME,
  async (job: Job<TrialFeedbackJobData>, token?: string) => {
    const outcome = await processTrialFeedbackSubscription(
      job.data.subscriptionId
    );

    if (outcome.status === 'outside_window') {
      const anchorDate = outcome.nextAllowedAtMs
        ? new Date(outcome.nextAllowedAtMs)
        : new Date();
      const nextSlotMs = await reserveNextTrialFeedbackSlotMs(anchorDate);
      logger.info(
        '[TrialFeedbackWorker] Fora da janela 18h-20h BRT — reagendando para próximo horário permitido',
        {
          subscriptionId: job.data.subscriptionId,
          phone: job.data.phone,
          scheduledFor: new Date(nextSlotMs).toISOString(),
        }
      );
      await job.moveToDelayed(nextSlotMs, token);
      throw new DelayedError();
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

trialFeedbackWorker.on('failed', (job, err) => {
  logger.error('[TrialFeedbackWorker] Falha no job de feedback pós-teste', {
    jobId: job?.id,
    subscriptionId: job?.data?.subscriptionId,
    phone: job?.data?.phone,
    error: err.message,
  });
});

trialFeedbackWorker.on('error', (err) => {
  logger.error(
    '[TrialFeedbackWorker] Erro no worker de feedback pós-teste',
    err
  );
});

export { trialFeedbackWorker };
