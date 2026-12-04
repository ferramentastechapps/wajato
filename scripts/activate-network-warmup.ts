/**
 * Script de ativação do Network Warmup
 *
 * Roda 1x para inicializar sistema de aquecimento entre chips.
 * Depois disso, scheduler mantém automaticamente.
 */

import { initializeNetworkWarmup } from '../src/workers/network-warmup-worker';

console.log('=== Ativando Network Warmup ===');
console.log('Chips começarão a conversar entre si automaticamente');
console.log('Padrão: +1 contato a cada 2 dias até malha completa\n');

initializeNetworkWarmup()
  .then(() => {
    console.log('\n✅ Network Warmup ativado!');
    console.log('Scheduler agora gerencia automaticamente.');
    console.log('Chips enviarão ~3 msgs/dia entre si de forma natural.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Erro ao ativar:', err);
    process.exit(1);
  });
