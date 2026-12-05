import { runProxySelfHealer } from '../lib/proxy-healer';
import { logger } from '../lib/logger';

const CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutos

async function main() {
  logger.info('[ProxyHealerWorker] Iniciado - verificação a cada 5 minutos');

  // Primeira verificação imediata
  await runProxySelfHealer();

  // Loop periódico
  setInterval(async () => {
    try {
      await runProxySelfHealer();
    } catch (error: any) {
      logger.error('[ProxyHealerWorker] Erro:', error.message);
    }
  }, CHECK_INTERVAL_MS);
}

main().catch((error) => {
  logger.error('[ProxyHealerWorker] Falha crítica:', error);
  process.exit(1);
});
