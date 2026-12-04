/**
 * Network Warmup Worker
 *
 * Inicializa e mantém aquecimento automático entre chips.
 * Roda via cron diário do scheduler-worker existente.
 */

import { NetworkWarmup } from '../lib/network-warmup';

export async function runNetworkWarmup() {
  console.log('[NetworkWarmup Worker] Iniciando processamento diário');

  try {
    // 1. Agenda mensagens do dia (distribui ao longo de 12h)
    await NetworkWarmup.scheduleToday();

    // 2. Processa fila a cada execução (scheduler roda a cada 5min)
    await NetworkWarmup.processQueue();

    console.log('[NetworkWarmup Worker] Processamento concluído');
  } catch (error: any) {
    console.error('[NetworkWarmup Worker] Erro:', error.message);
  }
}

// Função de inicialização (rodar 1x ao ativar sistema)
export async function initializeNetworkWarmup() {
  console.log('[NetworkWarmup] Inicializando sistema pela primeira vez...');
  await NetworkWarmup.initialize();
  await NetworkWarmup.scheduleToday();
  console.log('[NetworkWarmup] Sistema ativado! Chips começarão a conversar entre si.');
}
