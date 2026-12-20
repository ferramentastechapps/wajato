/**
 * template-followup-worker.ts
 * Worker BullMQ que verifica 5 minutos após o envio do template se o cliente
 * respondeu; caso não tenha enviado nenhuma mensagem, pergunta se conseguiu baixar
 * e, se não, onde está tentando baixar.
 */
import { Job, Worker } from 'bullmq';
import { logger } from '../lib/logger';
import { redisConfiguration } from '../lib/redis';
import {
  processTemplateDownloadCheck,
  type TemplateDownloadCheckJobData,
} from '../lib/template-followup';
import { TEMPLATE_FOLLOWUP_QUEUE_NAME } from '../lib/template-followup-queue';

const templateFollowUpWorker = new Worker<TemplateDownloadCheckJobData>(
  TEMPLATE_FOLLOWUP_QUEUE_NAME,
  async (job: Job<TemplateDownloadCheckJobData>) => {
    const result = await processTemplateDownloadCheck(job.data);
    if (result.status === 'skipped') {
      logger.info('[TemplateFollowUpWorker] Check pós-template ignorado', {
        phone: job.data.phone,
        reason: result.reason,
      });
    }
  },
  {
    connection: redisConfiguration,
    concurrency: 3,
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
