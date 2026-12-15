import { prisma } from './prisma';
import { redisConnection } from './redis';
import { logger } from './logger';

/**
 * Gera um limite diário com variação natural (jitter) de ±10 mensagens (ex: 190 a 210 para base 200).
 * Impede que o WhatsApp detecte automação por limites fixos idênticos todo dia.
 */
export function generateDailyLimitWithJitter(baseLimit: number = 200): number {
  const safeBase = baseLimit > 0 ? baseLimit : 200;
  const jitter = Math.floor(Math.random() * 21) - 10;
  return Math.max(10, safeBase + jitter);
}

/**
 * Registra leitura de mensagem (READ) confirmada para o chip, acumulando score de engajamento por hora
 */
export async function recordChipReadEngagement(
  instanceName: string
): Promise<void> {
  try {
    const currentHourBRT = (new Date().getUTCHours() - 3 + 24) % 24;
    const key = `chip:${instanceName}:reads_hour:${currentHourBRT}`;
    await redisConnection.incr(key);
    await redisConnection.expire(key, 7 * 24 * 60 * 60);
  } catch (err: unknown) {
    logger.error(
      '[ChipRouter] Erro ao registrar engajamento de leitura do chip:',
      { error: err instanceof Error ? err.message : undefined }
    );
  }
}

/**
 * Registra o sucesso de um envio em um chip
 */
export async function reportChipSuccess(instanceName: string): Promise<void> {
  try {
    await prisma.whatsAppInstance.updateMany({
      where: { name: instanceName },
      data: {
        dailyMsgCount: { increment: 1 },
        healthScore: { increment: 1 },
        unrepliedMsgCount: { increment: 1 },
      },
    });

    const instance = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
    });
    if (instance && instance.healthScore > 100) {
      await prisma.whatsAppInstance.update({
        where: { name: instanceName },
        data: { healthScore: 100 },
      });
    }
  } catch (error: unknown) {
    logger.error(
      '[ChipRouter] Erro ao reportar sucesso do chip:',
      error instanceof Error ? error : { error: String(error) }
    );
  }
}

/**
 * Registra uma falha de envio em um chip
 */
export async function reportChipFailure(
  instanceName: string,
  errorMsg: string
): Promise<void> {
  try {
    logger.warn(
      `[ChipRouter] Registrando falha para a instância ${instanceName}. Erro: ${errorMsg}`
    );

    const instance = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
    });
    if (!instance) return;

    const lower = errorMsg.toLowerCase();
    const isExplicitLogout = [
      'logout',
      'logged out',
      'session expired',
      'unauthorized',
      '401',
    ].some((term) => lower.includes(term));

    const isTransient = [
      'connection closed',
      'socket hang up',
      'econnreset',
      '428',
      'stream errored',
    ].some((term) => lower.includes(term));

    const penalty = isExplicitLogout ? 20 : isTransient ? 1 : 3;
    const newScore = Math.max(0, instance.healthScore - penalty);

    await prisma.whatsAppInstance.update({
      where: { name: instanceName },
      data: {
        healthScore: newScore,
        status:
          newScore <= 0 || isExplicitLogout ? 'DISCONNECTED' : instance.status,
      },
    });
  } catch (error: unknown) {
    logger.error(
      '[ChipRouter] Erro ao reportar falha do chip:',
      error instanceof Error ? error : { error: String(error) }
    );
  }
}

/**
 * Zera o contador diário de mensagens de todos os chips (executar em cron / início do dia)
 */
export async function resetDailyMsgCounters(): Promise<void> {
  try {
    const instances = await prisma.whatsAppInstance.findMany({
      select: { id: true, maxDailyLimit: true },
    });
    for (const inst of instances) {
      const newLimitToday = generateDailyLimitWithJitter(
        inst.maxDailyLimit || 200
      );
      await prisma.whatsAppInstance.update({
        where: { id: inst.id },
        data: {
          dailyMsgCount: 0,
          dailyLimitToday: newLimitToday,
        },
      });
    }
    logger.info(
      `[ChipRouter] Contadores diários resetados com limites aleatórios (jitter) para ${instances.length} chips.`
    );
  } catch (error: unknown) {
    logger.error(
      '[ChipRouter] Erro ao resetar contadores diários:',
      error instanceof Error ? error : { error: String(error) }
    );
  }
}
