/**
 * Network Warmup Worker
 *
 * Inicializa e mantém aquecimento automático entre chips.
 * Roda via cron diário do scheduler-worker existente.
 */

import { NetworkWarmup } from '../lib/network-warmup';
import { logger } from '../lib/logger';

export async function runNetworkWarmup() {
  logger.info('[NetworkWarmup Worker] Iniciando processamento diário');

  try {
    await NetworkWarmup.scheduleToday();
    await NetworkWarmup.processQueue();
    logger.info('[NetworkWarmup Worker] Processamento concluído');
  } catch (error: unknown) {
    logger.error('[NetworkWarmup Worker] Erro:', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function initializeNetworkWarmup() {
  logger.info('[NetworkWarmup] Inicializando sistema pela primeira vez...');
  await NetworkWarmup.initialize();
  await NetworkWarmup.scheduleToday();
  logger.info(
    '[NetworkWarmup] Sistema ativado! Chips começarão a conversar entre si.'
  );
}
