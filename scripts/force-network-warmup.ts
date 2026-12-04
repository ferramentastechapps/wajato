import { NetworkWarmup } from '../src/lib/network-warmup';

console.log('[Force] Executando processQueue...');

NetworkWarmup.processQueue()
  .then(() => {
    console.log('[Force] ✅ ProcessQueue executado');
    process.exit(0);
  })
  .catch((err) => {
    console.error('[Force] ❌ Erro:', err.message);
    console.error(err.stack);
    process.exit(1);
  });
