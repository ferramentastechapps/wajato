import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { redisConnection } from './redis';
import { logger } from './logger';

export const DEFAULT_INSTANCE =
  process.env.EVOLUTION_INSTANCE_NAME || 'wajato-session';
export const MAX_DAILY_MESSAGES_PER_CHIP = 200;

/**
 * Gera um limite diário com variação natural (jitter) de ±10 mensagens (ex: 190 a 210 para base 200).
 * Impede que o WhatsApp detecte automação por limites fixos idênticos todo dia.
 */
export function generateDailyLimitWithJitter(baseLimit: number = 200): number {
  const safeBase = baseLimit > 0 ? baseLimit : 200;
  const jitter = Math.floor(Math.random() * 21) - 10;
  return Math.max(10, safeBase + jitter);
}

function buildChipWhereClause(
  excludeInstances: string[],
  allowedInstances: string[] | null | undefined,
  onlyMature: boolean
): Prisma.WhatsAppInstanceWhereInput {
  const whereClause: Prisma.WhatsAppInstanceWhereInput = {
    status: 'CONNECTED',
    healthScore: { gt: 20 },
  };

  if (allowedInstances && allowedInstances.length > 0) {
    whereClause.name = {
      in: allowedInstances,
      ...(excludeInstances.length > 0 ? { notIn: excludeInstances } : {}),
    };
    return whereClause;
  }

  if (onlyMature) {
    whereClause.allowCampaigns = true;
  }
  if (excludeInstances.length > 0) {
    whereClause.name = { notIn: excludeInstances };
  }
  return whereClause;
}

async function fetchHealthyInstances(
  whereClause: Prisma.WhatsAppInstanceWhereInput
) {
  let instancesFound = await prisma.whatsAppInstance.findMany({
    where: whereClause,
  });

  if (instancesFound.length === 0) {
    instancesFound = await prisma.whatsAppInstance.findMany({
      where: { ...whereClause, healthScore: { gt: 0 } },
    });
    if (instancesFound.length > 0) {
      logger.warn(
        '[ChipRouter] Nenhum chip com saúde > 20%. Usando chips conectados com saúde reduzida (>0) para permitir recuperação.'
      );
    }
  }

  return instancesFound.filter((inst) => {
    const capToday =
      inst.dailyLimitToday || inst.maxDailyLimit || MAX_DAILY_MESSAGES_PER_CHIP;
    return inst.dailyMsgCount < capToday;
  });
}

function resolveEmptyHealthyFallback(
  allowedInstances: string[] | null | undefined,
  onlyMature: boolean
): string {
  if (allowedInstances && allowedInstances.length > 0) {
    logger.warn(
      `[ChipRouter] Nenhuma instância disponível dentro das permitidas: [${allowedInstances.join(', ')}]. Usando primeira da lista.`
    );
    return allowedInstances[0];
  }
  if (onlyMature) {
    throw new Error(
      `Nenhum chip habilitado para disparos em massa. ` +
        `Ative "Pode Disparar" em pelo menos um chip maturado na tela de Conexões, ` +
        `ou aguarde a maturação automática ao atingir 100% de aquecimento.`
    );
  }
  throw new Error(
    `Nenhuma instância de WhatsApp conectada e saudável encontrada no banco.`
  );
}

async function selectHighestScoringInstance(
  activeInstances: Awaited<ReturnType<typeof prisma.whatsAppInstance.findMany>>
) {
  const currentHourBRT = (new Date().getUTCHours() - 3 + 24) % 24;
  const scoredInstances = await Promise.all(
    activeInstances.map(async (inst) => {
      let hourBonus = 0;
      try {
        const readsInHour = await redisConnection.get(
          `chip:${inst.name}:reads_hour:${currentHourBRT}`
        );
        if (readsInHour) {
          hourBonus = Math.min(parseInt(readsInHour, 10) * 2, 20);
        }
      } catch {
        // Ignora silenciosamente se Redis oscilar
      }

      const maxCap =
        inst.dailyLimitToday ||
        inst.maxDailyLimit ||
        MAX_DAILY_MESSAGES_PER_CHIP;
      const usagePercent = (inst.dailyMsgCount / maxCap) * 100;
      const capacityScore = Math.max(0, 100 - usagePercent);
      const compositeScore =
        inst.healthScore * 0.3 + capacityScore * 3.0 + hourBonus;

      return { instance: inst, compositeScore };
    })
  );

  scoredInstances.sort((a, b) => b.compositeScore - a.compositeScore);
  return { selected: scoredInstances[0].instance, currentHourBRT };
}

/**
 * Seleciona a melhor instância de WhatsApp conectada e saudável para envio.
 */
export async function getNextWhatsAppInstance(
  excludeInstances: string[] = [],
  allowedInstances?: string[] | null,
  onlyMature: boolean = true
): Promise<string> {
  try {
    const whereClause = buildChipWhereClause(
      excludeInstances,
      allowedInstances,
      onlyMature
    );
    const healthyInstances = await fetchHealthyInstances(whereClause);

    if (healthyInstances.length === 0) {
      return resolveEmptyHealthyFallback(allowedInstances, onlyMature);
    }

    const activeInstances = healthyInstances.filter((inst) => {
      if (
        inst.unrepliedBlockEnabled &&
        inst.unrepliedMsgCount >= inst.maxUnrepliedLimit
      ) {
        logger.warn(
          `[ChipRouter] Instância ${inst.name} ignorada: atingiu o limite de ${inst.unrepliedMsgCount}/${inst.maxUnrepliedLimit} mensagens sem resposta.`
        );
        return false;
      }
      return true;
    });

    if (activeInstances.length === 0) {
      // Não cair no DEFAULT_INSTANCE: ele não existe na Evolution e devolve "not authorized"
      const err = new Error(
        'Todos os chips conectados atingiram o limite de mensagens sem resposta.'
      );
      err.name = 'NoChipAvailableError';
      throw err;
    }

    const { selected, currentHourBRT } =
      await selectHighestScoringInstance(activeInstances);
    logger.info(
      `[ChipRouter] Instância selecionada: ${selected.name} ` +
        `(allowCampaigns=${selected.allowCampaigns}, Envios hoje: ${selected.dailyMsgCount}, ` +
        `Saúde: ${selected.healthScore}%, Hora BRT: ${currentHourBRT}h)`
    );
    return selected.name;
  } catch (error: unknown) {
    logger.error(
      '[ChipRouter] Erro ao selecionar instância:',
      error instanceof Error ? error : { error: String(error) }
    );
    throw error;
  }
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
