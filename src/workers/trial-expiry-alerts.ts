/**
 * trial-expiry-alerts.ts
 * Worker standalone para alertas de expiração de teste (também executado pelo scheduler-worker).
 */
import { logger } from '../lib/logger';
import { runTrialExpiryAlerts } from '../lib/trial-alerts';
import { enqueuePendingTrialFeedbacks } from '../lib/trial-feedback';
import { syncExpiredTrialsToRecovery } from '../lib/crm-pipeline';

const TRIAL_ALERT_POLL_MS = 2 * 60 * 1000;

let isRunning = false;

export async function runTrialAlertsTick(): Promise<void> {
  if (isRunning) return;
  isRunning = true;
  try {
    await runTrialExpiryAlerts();
    await enqueuePendingTrialFeedbacks();
    await syncExpiredTrialsToRecovery();
  } finally {
    isRunning = false;
  }
}

export function startTrialExpiryAlertsLoop(): NodeJS.Timeout {
  logger.info(
    '[TrialAlerts] Monitoramento de expiração de testes iniciado (a cada 2 min).'
  );
  void runTrialAlertsTick();
  return setInterval(() => {
    void runTrialAlertsTick();
  }, TRIAL_ALERT_POLL_MS);
}

const isDirectEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('trial-expiry-alerts');

if (isDirectEntry) {
  startTrialExpiryAlertsLoop();
}
