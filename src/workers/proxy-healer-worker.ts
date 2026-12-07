import { runProxySelfHealer } from '../lib/proxy-healer';
import { logger } from '../lib/logger';

const CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutos

async function main() {
  logger.info('[ProxyHealerWorker] Iniciado - verificação a cada 5 minutos');

  await runProxySelfHealer();

  setInterval(async () => {
    try {
      await runProxySelfHealer();
    } catch (error: unknown) {
      logger.error('[ProxyHealerWorker] Erro:', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, CHECK_INTERVAL_MS);
}

main().catch((error: unknown) => {
  logger.error(
    '[ProxyHealerWorker] Falha crítica:',
    error instanceof Error ? error : { error: String(error) }
  );
  process.exit(1);
});
