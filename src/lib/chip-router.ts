import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { redisConnection } from './redis';
import { logger } from './logger';
import { getConnectionState } from './evolution/instance-lifecycle';
import {
  type ChipTrafficCategory,
  MAX_MSGS_PER_INSTANCE_PER_HOUR,
  getChipCategoryDailyCount,
  getChipLastUsedAt,
  getInstanceDailyCount,
  getInstanceHourlyCount,
  recordChipLastUsed,
} from './warmup-rate-limiter';

export {
  ensureDailyChipCountersReset,
  generateDailyLimitWithJitter,
  recordChipReadEngagement,
  reportChipSuccess,
  reportChipFailure,
  resetDailyMsgCounters,
} from './chip-router-reporting';

export const DEFAULT_INSTANCE =
  process.env.EVOLUTION_INSTANCE_NAME || 'wajato-session';
export const MAX_DAILY_MESSAGES_PER_CHIP = 200;

export interface GetNextInstanceOptions {
  markUsed?: boolean;
}

type WhatsAppInstanceRow = Awaited<
  ReturnType<typeof prisma.whatsAppInstance.findMany>
>[number];

interface HealthyChipCandidate {
  instance: WhatsAppInstanceRow;
  effectiveDailyCount: number;
  effectiveCampaignCount: number;
}

interface ScoredChipCandidate extends HealthyChipCandidate {
  hourlyCount: number;
  lastUsedAt: number;
  compositeScore: number;
}

async function getLiveConnectionState(instanceName: string): Promise<string> {
  return getConnectionState(instanceName);
}

function createNoChipError(message: string): Error {
  const err = new Error(message);
  err.name = 'NoChipAvailableError';
  return err;
}

async function safeGetDailyCount(instanceName: string): Promise<number> {
  try {
    const count = await getInstanceDailyCount(instanceName);
    return Number.isFinite(count) ? count : 0;
  } catch {
    return 0;
  }
}

async function safeGetCategoryDailyCount(
  instanceName: string,
  category: ChipTrafficCategory
): Promise<number> {
  try {
    const count = await getChipCategoryDailyCount(instanceName, category);
    return Number.isFinite(count) ? count : 0;
  } catch {
    return 0;
  }
}

async function safeGetHourlyCount(instanceName: string): Promise<number> {
  try {
    const count = await getInstanceHourlyCount(instanceName);
    return Number.isFinite(count) ? count : 0;
  } catch {
    return 0;
  }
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
): Promise<HealthyChipCandidate[]> {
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

  const verifiedInstances = await Promise.all(
    instancesFound.map(async (instance) => {
      const state = await getLiveConnectionState(instance.name);
      if (state !== 'CONNECTED') {
        logger.warn(
          `[ChipRouter] Instância ${instance.name} removida: Evolution reporta ${state}.`
        );
        await prisma.whatsAppInstance.update({
          where: { id: instance.id },
          data: { status: state },
        });
        return null;
      }
      return instance;
    })
  );

  const withDailyCounts = await Promise.all(
    verifiedInstances
      .filter((instance): instance is WhatsAppInstanceRow => instance !== null)
      .map(async (inst) => {
        const [redisDaily, redisCampaignDaily] = await Promise.all([
          safeGetDailyCount(inst.name),
          safeGetCategoryDailyCount(inst.name, 'CAMPAIGN'),
        ]);
        return {
          instance: inst,
          effectiveDailyCount: Math.max(inst.dailyMsgCount, redisDaily),
          effectiveCampaignCount: Math.max(
            inst.campaignDailyMsgCount ?? 0,
            redisCampaignDaily
          ),
        };
      })
  );

  return withDailyCounts.filter(
    ({ instance, effectiveDailyCount, effectiveCampaignCount }) => {
      const campaignCap =
        instance.campaignDailyLimit ??
        instance.dailyLimitToday ??
        instance.maxDailyLimit ??
        MAX_DAILY_MESSAGES_PER_CHIP;
      const capToday =
        instance.dailyLimitToday ||
        instance.maxDailyLimit ||
        MAX_DAILY_MESSAGES_PER_CHIP;
      return (
        effectiveCampaignCount < campaignCap && effectiveDailyCount < capToday
      );
    }
  );
}

function resolveEmptyHealthyFallback(
  allowedInstances: string[] | null | undefined,
  onlyMature: boolean
): never {
  if (allowedInstances && allowedInstances.length > 0) {
    throw createNoChipError(
      `Nenhum dos chips selecionados ([${allowedInstances.join(', ')}]) está conectado e disponível dentro do limite diário.`
    );
  }
  if (onlyMature) {
    throw createNoChipError(
      `Nenhum chip habilitado para disparos em massa. ` +
        `Ative "Pode Disparar" em pelo menos um chip maturado na tela de Conexões, ` +
        `ou aguarde a maturação automática ao atingir 100% de aquecimento.`
    );
  }
  throw createNoChipError(
    `Nenhuma instância de WhatsApp conectada e saudável encontrada no banco.`
  );
}

async function selectNextRotatingInstance(
  eligibleCandidates: HealthyChipCandidate[]
): Promise<{ selected: ScoredChipCandidate; currentHourBRT: number }> {
  const currentHourBRT = (new Date().getUTCHours() - 3 + 24) % 24;
  const withHourly = await Promise.all(
    eligibleCandidates.map(async (candidate) => ({
      ...candidate,
      hourlyCount: await safeGetHourlyCount(candidate.instance.name),
    }))
  );

  const withinHourly = withHourly.filter((candidate) => {
    if (candidate.hourlyCount >= MAX_MSGS_PER_INSTANCE_PER_HOUR) {
      logger.warn(
        `[ChipRouter] Instância ${candidate.instance.name} ignorada: atingiu o limite horário (${candidate.hourlyCount}/${MAX_MSGS_PER_INSTANCE_PER_HOUR} msgs/h).`
      );
      return false;
    }
    return true;
  });

  if (withinHourly.length === 0) {
    throw createNoChipError(
      `Todos os chips conectados atingiram o limite horário de ${MAX_MSGS_PER_INSTANCE_PER_HOUR} mensagens.`
    );
  }

  const scoredInstances: ScoredChipCandidate[] = await Promise.all(
    withinHourly.map(async (candidate) => {
      const {
        instance,
        effectiveDailyCount,
        effectiveCampaignCount,
        hourlyCount,
      } = candidate;
      let hourBonus = 0;
      try {
        const readsInHour = await redisConnection.get(
          `chip:${instance.name}:reads_hour:${currentHourBRT}`
        );
        if (readsInHour) {
          hourBonus = Math.min(parseInt(readsInHour, 10) * 2, 20);
        }
      } catch {
        // Ignora silenciosamente se Redis oscilar
      }

      const lastUsedAt = await getChipLastUsedAt(instance.name);
      const maxCap =
        instance.campaignDailyLimit ??
        instance.dailyLimitToday ??
        instance.maxDailyLimit ??
        MAX_DAILY_MESSAGES_PER_CHIP;
      const usagePercent = (effectiveCampaignCount / maxCap) * 100;
      const capacityScore = Math.max(0, 100 - usagePercent);
      const compositeScore =
        instance.healthScore * 0.3 + capacityScore * 3.0 + hourBonus;

      return {
        instance,
        effectiveDailyCount,
        effectiveCampaignCount,
        hourlyCount,
        lastUsedAt,
        compositeScore,
      };
    })
  );

  // Rodízio real (LRU): quem está há mais tempo sem enviar vai primeiro;
  // em empate (ex: início limpo), usa menor carga na última hora e melhor score.
  scoredInstances.sort((a, b) => {
    if (a.lastUsedAt !== b.lastUsedAt) {
      return a.lastUsedAt - b.lastUsedAt;
    }
    if (a.hourlyCount !== b.hourlyCount) {
      return a.hourlyCount - b.hourlyCount;
    }
    return b.compositeScore - a.compositeScore;
  });

  return { selected: scoredInstances[0], currentHourBRT };
}

/**
 * Seleciona a próxima instância de WhatsApp conectada e saudável em rodízio para envio.
 */
export async function getNextWhatsAppInstance(
  excludeInstances: string[] = [],
  allowedInstances?: string[] | null,
  onlyMature: boolean = true,
  options?: GetNextInstanceOptions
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

    const activeInstances = healthyInstances.filter(({ instance }) => {
      if (
        instance.unrepliedBlockEnabled &&
        instance.unrepliedMsgCount >= instance.maxUnrepliedLimit
      ) {
        logger.warn(
          `[ChipRouter] Instância ${instance.name} ignorada: atingiu o limite de ${instance.unrepliedMsgCount}/${instance.maxUnrepliedLimit} mensagens sem resposta.`
        );
        return false;
      }
      return true;
    });

    if (activeInstances.length === 0) {
      // Não cair no DEFAULT_INSTANCE: ele não existe na Evolution e devolve "not authorized"
      throw createNoChipError(
        'Todos os chips conectados atingiram o limite de mensagens sem resposta.'
      );
    }

    const { selected, currentHourBRT } =
      await selectNextRotatingInstance(activeInstances);
    if (options?.markUsed !== false) {
      await recordChipLastUsed(selected.instance.name);
    }
    logger.info(
      `[ChipRouter] Instância selecionada: ${selected.instance.name} ` +
        `(allowCampaigns=${selected.instance.allowCampaigns}, Envios hoje: ${selected.effectiveDailyCount}, ` +
        `Última hora: ${selected.hourlyCount}/${MAX_MSGS_PER_INSTANCE_PER_HOUR}, ` +
        `Saúde: ${selected.instance.healthScore}%, Hora BRT: ${currentHourBRT}h)`
    );
    return selected.instance.name;
  } catch (error: unknown) {
    logger.error(
      '[ChipRouter] Erro ao selecionar instância:',
      error instanceof Error ? error : { error: String(error) }
    );
    throw error;
  }
}
