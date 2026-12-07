/**
 * warmup-worker.ts
 * Worker de processamento de aquecimento profissional.
 */

import { Worker, Job } from 'bullmq';
import { redisConnection } from '../lib/redis';
import { prisma } from '../lib/prisma';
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

async function scheduleBidirectionalPartnerIfNeeded(
  campaign: any,
  sourceInstance: string,
  logs: Array<{ status: string; fromInstance: string }>,
  isFirstMessageOfDay: boolean | undefined,
  topic: string
): Promise<boolean> {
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

  console.log(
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

export const warmupWorker = new Worker(
  WARMUP_QUEUE_NAME,
  async (job: Job<WarmupJobData>) => {
    const { campaignId, isFirstMessageOfDay, currentTopic } = job.data;

    const initialCampaign = await prisma.warmupCampaign.findUnique({
      where: { id: campaignId },
    });

    if (!initialCampaign || initialCampaign.status !== 'RUNNING') {
      console.log(`[Warmup Worker] Campanha ${campaignId} inativa. Ignorando.`);
      return;
    }

    const campaign = await rolloverCampaignDayIfNeeded(initialCampaign);

    const sourceInstance = job.data.sourceInstance || campaign.sourceInstance;
    const targetPhone = job.data.targetPhone || campaign.targetPhone;

    console.log(
      `[Warmup Worker] Job recebido | Campanha: ${campaignId} | Instância: ${sourceInstance} | Destinatário: ${targetPhone}`
    );

    if (await checkPreSendGates(campaign, sourceInstance, targetPhone)) {
      return;
    }

    const acquired = await acquireInstanceSlot(sourceInstance);
    if (!acquired) {
      console.log(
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
      if (
        shouldTakeRestPeriod(campaign.msgsSentToday) &&
        !isFirstMessageOfDay
      ) {
        const restDuration = getRestPeriodDurationMs();
        console.log(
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
        return;
      }

      const logs = await prisma.warmupLog.findMany({
        where: { campaignId },
        orderBy: { createdAt: 'desc' },
        take: 12,
      });

      const recentTopics = logs
        .slice(-3)
        .map((l) => l.message.substring(0, 30));
      const topic = currentTopic || selectConversationTopic(recentTopics);

      if (
        await scheduleBidirectionalPartnerIfNeeded(
          campaign,
          sourceInstance,
          logs,
          isFirstMessageOfDay,
          topic
        )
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

      console.log(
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
          messageType: res.messageType as any,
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
    } finally {
      await releaseInstanceSlot(sourceInstance);
    }
  },
  {
    connection: redisConnection as any,
    concurrency: 5,
    lockDuration: 120000,
  }
);

warmupWorker.on('completed', (job) => {
  console.log(`[Warmup Worker] ✅ Job ${job.id} concluído.`);
});

warmupWorker.on('failed', (job, err) => {
  console.error(`[Warmup Worker] ❌ Job ${job?.id} falhou: ${err.message}`);
});

warmupWorker.on('error', (err) => {
  const errMsg = (err as any)?.message || String(err);
  console.error('[Warmup Worker] ⚠️ Erro fatal no Worker:', err);
  if (errMsg.includes('READONLY')) {
    console.error(
      '[Warmup Worker] ⚠️ Redis em modo READONLY (replica). O worker vai aguardar reconexão automática.'
    );
  }
});
