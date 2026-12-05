import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { evolutionApi } from '../lib/evolution';

/**
 * Worker que monitora chips DISCONNECTED/INITIALIZING e tenta reconectar
 * automaticamente se a sessão ainda existe no Evolution.
 *
 * Roda a cada 2 minutos.
 */

async function reconnectDisconnectedChips() {
  try {
    const disconnected = await prisma.whatsAppInstance.findMany({
      where: {
        status: { in: ['DISCONNECTED', 'INITIALIZING'] },
      },
    });

    if (disconnected.length === 0) {
      logger.info('[ReconnectWorker] Nenhum chip desconectado');
      return;
    }

    logger.info(`[ReconnectWorker] Encontrados ${disconnected.length} chips desconectados, tentando reconectar...`);

    for (const chip of disconnected) {
      try {
        // Tenta conectar via Evolution API (restartInstance força reconexão se sessão existe)
        const result = await evolutionApi.restartInstance(chip.name);

        if (result.success) {
          logger.info(`[ReconnectWorker] ✓ Chip ${chip.name} reconectando...`);

          // Aguarda 3s e verifica status
          await new Promise(resolve => setTimeout(resolve, 3000));

          const state = await evolutionApi.getConnectionState(chip.name);

          if (state === 'CONNECTED') {
            await prisma.whatsAppInstance.update({
              where: { id: chip.id },
              data: {
                status: 'CONNECTED',
                updatedAt: new Date(),
              },
            });
            logger.info(`[ReconnectWorker] ✅ Chip ${chip.name} RECONECTADO`);
          } else {
            logger.warn(`[ReconnectWorker] ⚠️ Chip ${chip.name} precisa escanear QR code (sessão perdida)`);
          }
        }
      } catch (error: any) {
        // 404 = instância não existe no Evolution, pula
        if (error.response?.status === 404) {
          logger.warn(`[ReconnectWorker] Chip ${chip.name} não existe no Evolution (UUID mudou ou nunca foi criado)`);
          continue;
        }

        logger.error(`[ReconnectWorker] Erro ao reconectar ${chip.name}:`, error.message);
      }
    }
  } catch (error: any) {
    logger.error('[ReconnectWorker] Erro na rotina de reconexão:', error.message);
  }
}

// Loop infinito a cada 2 minutos
async function main() {
  logger.info('[ReconnectWorker] Iniciado — verificando chips desconectados a cada 2min');

  while (true) {
    await reconnectDisconnectedChips();
    await new Promise(resolve => setTimeout(resolve, 120_000)); // 2min
  }
}

main().catch((err) => {
  logger.error('[ReconnectWorker] Falha crítica:', err);
  process.exit(1);
});
