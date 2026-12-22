import { prisma } from '../prisma';
import { logger } from '../logger';
import {
  computeWarmupProgress,
  isStageUpgrade,
  type WarmupStageValue,
} from './instances-protection';

/**
 * Recalcula e persiste o estágio de aquecimento (FOUNDATION -> EXPANSION -> MATURED)
 * de um chip com base em suas campanhas individuais e grupos P2P.
 * Nunca faz downgrade de estágio já alcançado.
 */
export async function syncChipWarmupStageInDb(
  instanceName: string
): Promise<WarmupStageValue | null> {
  try {
    const inst = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
      select: { id: true, warmupStage: true, allowCampaigns: true },
    });
    if (!inst) return null;

    const [userCampaigns, userPools] = await Promise.all([
      prisma.warmupCampaign.findMany({
        where: {
          OR: [
            { sourceInstance: instanceName },
            { targetInstance: instanceName },
          ],
        },
        select: {
          id: true,
          currentDay: true,
          totalDays: true,
          heatScore: true,
          status: true,
          continuousMode: true,
          sourceInstance: true,
          targetInstance: true,
          targetPhone: true,
          targetPhones: true,
        },
      }),
      prisma.warmupPool.findMany({
        where: { instanceNames: { has: instanceName } },
        select: {
          id: true,
          currentDay: true,
          totalDays: true,
          heatScore: true,
          status: true,
          continuousMode: true,
          instanceNames: true,
        },
      }),
    ]);

    const warmup = computeWarmupProgress(userCampaigns, userPools, {
      instanceName,
      dbWarmupStage: inst.warmupStage,
    });

    if (isStageUpgrade(inst.warmupStage, warmup.warmupStage)) {
      await prisma.whatsAppInstance.update({
        where: { id: inst.id },
        data: {
          warmupStage: warmup.warmupStage,
          ...(warmup.warmupStage === 'MATURED' ? { allowCampaigns: true } : {}),
        },
      });
      logger.info(
        `[Warmup Stage] Chip ${instanceName} promovido: ${inst.warmupStage} -> ${warmup.warmupStage} (${warmup.warmupProgress}%, ${warmup.distinctContacts} contatos).`
      );
    }

    return warmup.warmupStage;
  } catch (err: unknown) {
    logger.warn('[Warmup Stage] Erro ao sincronizar estágio do chip:', {
      instanceName,
      error: err instanceof Error ? err.message : undefined,
    });
    return null;
  }
}

export async function syncChipsWarmupStageInDb(
  instanceNames: Array<string | null | undefined>
): Promise<void> {
  const uniqueNames = Array.from(
    new Set(
      instanceNames.filter((n): n is string => Boolean(n && n.trim() !== ''))
    )
  );
  await Promise.all(uniqueNames.map((name) => syncChipWarmupStageInDb(name)));
}
