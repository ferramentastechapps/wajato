/**
 * scheduler-worker.ts
 * Orquestrador de crons e auto-healers periódicos (campanhas, chips, assinaturas, proxies e aquecimento).
 */
import { logger } from '../lib/logger';
import { runProxySelfHealer } from '../lib/proxy-healer';
import { runNetworkWarmup } from './network-warmup-worker';
import {
  dispatchScheduledCampaigns,
  runCampaignAutoHealer,
} from './scheduler-campaign-jobs';
import {
  healStuckWarmupCampaigns,
  scheduleDailyUtcTask,
  syncWhatsAppInstancesWithEvolution,
} from './scheduler-healers';
import { monitorPreDisconnectionRisks } from '../lib/chip-pre-disconnect-alert';
import { startTrialExpiryAlertsLoop } from './trial-expiry-alerts';

logger.info('Worker de agendamento de campanhas (Scheduler) iniciado.');

const POLL_INTERVAL_MS = 60_000;
const PROXY_CHECK_INTERVAL_MS = 300_000;

setInterval(runCampaignAutoHealer, 30_000);

dispatchScheduledCampaigns();
setInterval(dispatchScheduledCampaigns, POLL_INTERVAL_MS);

async function runChipDailyResetCheck(source: string): Promise<void> {
  const { ensureDailyChipCountersReset } = await import('../lib/chip-router');
  const didReset = await ensureDailyChipCountersReset();
  if (didReset) {
    logger.info(`[Scheduler] ✅ Reset diário dos chips concluído (${source}).`);
  }
}

// Verificação imediata + a cada 60s garante o reset mesmo após sleep/reinício
runChipDailyResetCheck('startup').catch((err) =>
  logger.error('[Scheduler] Erro no reset diário inicial dos chips:', err)
);
setInterval(() => {
  runChipDailyResetCheck('periódico').catch((err) =>
    logger.error('[Scheduler] Erro no reset diário periódico dos chips:', err)
  );
}, POLL_INTERVAL_MS);

// Cron diário 00:05 BRT (03:05 UTC): garante virada de dia dos contadores
scheduleDailyUtcTask(3, 5, 'Reset de chips', async () => {
  logger.info('[Scheduler] Verificando reset diário dos contadores de chip...');
  await runChipDailyResetCheck('cron 00:05 BRT');
});

async function syncExpiredSubscriptions(source: string): Promise<void> {
  const { expireOverdueSubscriptions } = await import('../lib/subscriptions');
  await expireOverdueSubscriptions();
  logger.debug?.(
    `[Scheduler] Verificação de assinaturas vencidas (${source}).`
  );
}

syncExpiredSubscriptions('startup').catch((err) =>
  logger.error('[Scheduler] Erro ao verificar assinaturas vencidas:', err)
);
setInterval(
  () => {
    syncExpiredSubscriptions('periódico').catch((err) =>
      logger.error('[Scheduler] Erro ao verificar assinaturas vencidas:', err)
    );
  },
  5 * 60 * 1000
);

// Cron diário 09:05 BRT (12:05 UTC): avisos de vencimento de assinaturas
scheduleDailyUtcTask(12, 5, 'Avisos de vencimento', async () => {
  const { expireOverdueSubscriptions, runExpiryWarnings } =
    await import('../lib/subscriptions');
  logger.info(
    '[Scheduler] Iniciando avisos diários de vencimento de assinaturas...'
  );
  await expireOverdueSubscriptions();
  await runExpiryWarnings();
  logger.info('[Scheduler] ✅ Avisos de vencimento concluídos.');
});

// Cron diário 09:30 BRT (12:30 UTC): atualizar localização de proxies
scheduleDailyUtcTask(
  12,
  30,
  'Atualização de localização de proxies',
  async () => {
    const { updateProxiesLocation } =
      await import('../lib/proxy-location-updater');
    logger.info(
      '[Scheduler] Iniciando atualização de localização de proxies...'
    );
    await updateProxiesLocation();
    logger.info('[Scheduler] ✅ Localização de proxies atualizada.');
  }
);

healStuckWarmupCampaigns().catch((err) =>
  logger.error(
    '[Scheduler] Erro na verificação inicial de auto-healing do warmup:',
    err
  )
);
setInterval(() => {
  healStuckWarmupCampaigns().catch((err) =>
    logger.error(
      '[Scheduler] Erro na execução periódica do auto-healing do warmup:',
      err
    )
  );
}, 180_000);

syncWhatsAppInstancesWithEvolution().catch((err) =>
  logger.error('[Scheduler] Erro na sincronização inicial de instâncias:', err)
);
setInterval(syncWhatsAppInstancesWithEvolution, 60_000);

// Monitora padrões pré-desconexão e avisa no WhatsApp antes do chip cair (a cada 5 minutos)
monitorPreDisconnectionRisks().catch((err) =>
  logger.error('[Scheduler] Erro no monitoramento pré-desconexão inicial:', err)
);
setInterval(
  () => {
    monitorPreDisconnectionRisks().catch((err) =>
      logger.error('[Scheduler] Erro no monitoramento pré-desconexão:', err)
    );
  },
  5 * 60 * 1000
);

runProxySelfHealer().catch((err) =>
  logger.error('[Scheduler] Erro na verificação inicial de proxies:', err)
);
setInterval(() => {
  runProxySelfHealer().catch((err) =>
    logger.error('[Scheduler] Erro na execução periódica do Proxy Healer:', err)
  );
}, PROXY_CHECK_INTERVAL_MS);

setInterval(
  () => {
    runNetworkWarmup().catch((err) =>
      logger.error('[Scheduler] Erro no Network Warmup:', err)
    );
  },
  5 * 60 * 1000
);

startTrialExpiryAlertsLoop();
