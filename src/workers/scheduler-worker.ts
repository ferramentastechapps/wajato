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
  monitorUnhealthyChips,
} from './scheduler-healers';
import { startTrialExpiryAlertsLoop } from './trial-expiry-alerts';

logger.info('Worker de agendamento de campanhas (Scheduler) iniciado.');

const POLL_INTERVAL_MS = 60_000;
const PROXY_CHECK_INTERVAL_MS = 300_000;

setInterval(runCampaignAutoHealer, 30_000);

dispatchScheduledCampaigns();
setInterval(dispatchScheduledCampaigns, POLL_INTERVAL_MS);

// Cron diário 00:05 BRT (03:05 UTC): zera contadores diários dos chips
scheduleDailyUtcTask(3, 5, 'Reset de chips', async () => {
  const { resetDailyMsgCounters } = await import('../lib/chip-router');
  logger.info('[Scheduler] Iniciando reset diário dos contadores de chip...');
  await resetDailyMsgCounters();
  logger.info('[Scheduler] ✅ Reset diário dos chips concluído.');
});

// Cron diário 09:05 BRT (12:05 UTC): avisos de vencimento de assinaturas
scheduleDailyUtcTask(12, 5, 'Avisos de vencimento', async () => {
  const { runExpiryWarnings } = await import('../lib/subscriptions');
  logger.info(
    '[Scheduler] Iniciando avisos diários de vencimento de assinaturas...'
  );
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

// Monitora chips com saúde crítica a cada 30 minutos
monitorUnhealthyChips().catch((err) =>
  logger.error('[Scheduler] Erro no monitoramento inicial de chips:', err)
);
setInterval(
  () => {
    monitorUnhealthyChips().catch((err) =>
      logger.error('[Scheduler] Erro no monitoramento de chips:', err)
    );
  },
  30 * 60 * 1000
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
