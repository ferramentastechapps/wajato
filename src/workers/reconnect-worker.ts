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
        // Verifica se instância existe no Evolution
        const state = await evolutionApi.getConnectionState(chip.name);

        if (state === 'CONNECTED') {
          // Já conectado, apenas atualiza banco
          await prisma.whatsAppInstance.update({
            where: { id: chip.id },
            data: { status: 'CONNECTED', updatedAt: new Date() },
          });
          logger.info(`[ReconnectWorker] ✅ Chip ${chip.name} já está conectado`);
          continue;
        }

        // Tenta forçar conexão via Evolution Node (tem endpoint de connect)
        logger.info(`[ReconnectWorker] Tentando reconectar ${chip.name}...`);

        await evolutionApi.connect(chip.name);

        // Aguarda 5s e verifica se conectou
        await new Promise(resolve => setTimeout(resolve, 5000));

        const newState = await evolutionApi.getConnectionState(chip.name);

        if (newState === 'CONNECTED') {
          await prisma.whatsAppInstance.update({
            where: { id: chip.id },
            data: { status: 'CONNECTED', updatedAt: new Date() },
          });
          logger.info(`[ReconnectWorker] ✅ Chip ${chip.name} RECONECTADO`);
        } else {
          logger.warn(`[ReconnectWorker] ⚠️ Chip ${chip.name} não reconectou (precisa QR code ou sessão perdida)`);
        }
      } catch (error: any) {
        // 404 = instância não existe, pula
        if (error.response?.status === 404) {
          logger.warn(`[ReconnectWorker] Chip ${chip.name} não existe no Evolution`);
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
