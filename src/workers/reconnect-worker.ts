import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { evolutionApi } from '../lib/evolution';

/**
 * Worker que monitora chips DISCONNECTED/INITIALIZING e tenta reconectar
 * automaticamente se a sessão ainda existe no Evolution.
 *
 * Roda a cada 2 minutos.
 */

interface HttpErrorLike {
  response?: { status?: number };
  message?: string;
}

async function reconnectSingleChip(chip: {
  id: string;
  name: string;
}): Promise<void> {
  try {
    const state = await evolutionApi.getConnectionState(chip.name);

    if (state === 'CONNECTED') {
      await prisma.whatsAppInstance.update({
        where: { id: chip.id },
        data: { status: 'CONNECTED', updatedAt: new Date() },
      });
      logger.info(`[ReconnectWorker] ✅ Chip ${chip.name} já está conectado`);
      return;
    }

    logger.info(
      `[ReconnectWorker] ${chip.name} em ${state} — Evolution pode reconectar automaticamente`
    );
    await new Promise((resolve) => setTimeout(resolve, 5000));

    const newState = await evolutionApi.getConnectionState(chip.name);
    if (newState === 'CONNECTED') {
      await prisma.whatsAppInstance.update({
        where: { id: chip.id },
        data: { status: 'CONNECTED', updatedAt: new Date() },
      });
      logger.info(`[ReconnectWorker] ✅ Chip ${chip.name} RECONECTADO`);
    } else {
      logger.warn(
        `[ReconnectWorker] ⚠️ Chip ${chip.name} não reconectou (precisa QR code ou sessão perdida)`
      );
    }
  } catch (error: unknown) {
    const httpErr = error as HttpErrorLike | null;
    if (httpErr?.response?.status === 404) {
      logger.warn(
        `[ReconnectWorker] Chip ${chip.name} não existe no Evolution`
      );
      return;
    }

    const message = error instanceof Error ? error.message : httpErr?.message;
    logger.error(`[ReconnectWorker] Erro ao reconectar ${chip.name}:`, {
      error: message,
    });
  }
}

async function reconnectDisconnectedChips() {
  try {
    const disconnected = await prisma.whatsAppInstance.findMany({
      where: { status: { in: ['DISCONNECTED', 'INITIALIZING'] } },
    });

    if (disconnected.length === 0) {
      logger.info('[ReconnectWorker] Nenhum chip desconectado');
      return;
    }

    logger.info(
      `[ReconnectWorker] Encontrados ${disconnected.length} chips desconectados, tentando reconectar...`
    );

    for (const chip of disconnected) {
      await reconnectSingleChip(chip);
    }
  } catch (error: unknown) {
    logger.error('[ReconnectWorker] Erro na rotina de reconexão:', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function main() {
  logger.info(
    '[ReconnectWorker] Iniciado — verificando chips desconectados a cada 2min'
  );

  while (true) {
    await reconnectDisconnectedChips();
    await new Promise((resolve) => setTimeout(resolve, 120_000));
  }
}

main().catch((err: unknown) => {
  logger.error(
    '[ReconnectWorker] Falha crítica:',
    err instanceof Error ? err : { error: String(err) }
  );
  process.exit(1);
});
