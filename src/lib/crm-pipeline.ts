import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { logger } from './logger';
import { getPhoneCandidates } from './repositories/subscription-repository';
import {
  type FunnelRole,
  LEGACY_STAGE_UPGRADE_MAP,
  STANDARD_FUNNEL_STAGES,
  inferFunnelRoleFromStageName,
  shouldAdvanceStage,
} from './crm-pipeline-rules';

export type { FunnelRole };
export {
  syncCrmPipelineLeads,
  syncExpiredTrialsToRecovery,
} from './crm-pipeline-sync';

interface StageSummary {
  id: string;
  name: string;
  color: string;
  order: number;
  _count?: { contacts: number };
}

function canAutoUpgradeLegacyStages(stages: StageSummary[]): boolean {
  const legacyNames = ['Primeiro Contato', 'Apresentação', 'Negociação'];
  const foundLegacy = stages.filter((s) => legacyNames.includes(s.name));
  if (foundLegacy.length === 0) return false;

  const hasNewStages = stages.some((s) =>
    ['Recebeu Mensagem', 'Teste Gerado', 'Recuperação / Remarketing'].includes(
      s.name
    )
  );
  if (hasNewStages) return false;

  return foundLegacy.every((s) => (s._count?.contacts ?? 0) === 0);
}

async function applyStageUpgrades(stages: StageSummary[]): Promise<void> {
  const existingNames = new Set(stages.map((s) => s.name));
  for (const stage of stages) {
    const upgrade = LEGACY_STAGE_UPGRADE_MAP[stage.name];
    if (!upgrade) continue;
    if (upgrade.name !== stage.name && existingNames.has(upgrade.name)) {
      continue;
    }
    await prisma.crmStage.update({
      where: { id: stage.id },
      data: {
        name: upgrade.name,
        color: upgrade.color,
        order: upgrade.order,
      },
    });
    existingNames.delete(stage.name);
    existingNames.add(upgrade.name);
  }

  const refreshed = await prisma.crmStage.findMany({
    select: { name: true },
  });
  const currentNames = new Set(refreshed.map((s) => s.name));
  for (const spec of STANDARD_FUNNEL_STAGES) {
    if (currentNames.has(spec.name)) continue;
    const roleAlreadyMapped = refreshed.some(
      (s) => inferFunnelRoleFromStageName(s.name) === spec.role
    );
    if (!roleAlreadyMapped) {
      await prisma.crmStage.create({
        data: { name: spec.name, color: spec.color, order: spec.order },
      });
    }
  }
}

export async function ensureStandardCrmStages(options?: {
  forceUpgrade?: boolean;
}): Promise<void> {
  const stages = await prisma.crmStage.findMany({
    orderBy: { order: 'asc' },
    select: {
      id: true,
      name: true,
      color: true,
      order: true,
      _count: { select: { contacts: true } },
    },
  });

  if (stages.length === 0) {
    for (const spec of STANDARD_FUNNEL_STAGES) {
      await prisma.crmStage.create({
        data: { name: spec.name, color: spec.color, order: spec.order },
      });
    }
    return;
  }

  if (options?.forceUpgrade || canAutoUpgradeLegacyStages(stages)) {
    await applyStageUpgrades(stages);
  }
}

export async function resolveStageByRoleMap(): Promise<
  Map<FunnelRole, string>
> {
  await ensureStandardCrmStages();
  const stages = await prisma.crmStage.findMany({
    orderBy: { order: 'asc' },
    select: { id: true, name: true },
  });

  const roleMap = new Map<FunnelRole, string>();
  for (const stage of stages) {
    const role = inferFunnelRoleFromStageName(stage.name);
    if (role && !roleMap.has(role)) {
      roleMap.set(role, stage.id);
    }
  }
  return roleMap;
}

export async function getDefaultNewLeadStageId(): Promise<string | null> {
  try {
    const roleMap = await resolveStageByRoleMap();
    return roleMap.get('NEW_LEAD') ?? null;
  } catch {
    return null;
  }
}

export async function advanceContactCrmStage(params: {
  contactId?: string;
  phone?: string;
  targetRole: FunnelRole;
  force?: boolean;
  value?: number;
}): Promise<boolean> {
  try {
    const { contactId, phone, targetRole, force = false, value } = params;
    const candidates = phone ? getPhoneCandidates(phone) : [];
    if (!contactId && candidates.length === 0) return false;

    const contact = await prisma.contact.findFirst({
      where: contactId ? { id: contactId } : { phone: { in: candidates } },
      select: {
        id: true,
        stageId: true,
        value: true,
        stage: { select: { name: true } },
      },
    });
    if (!contact) return false;

    const roleMap = await resolveStageByRoleMap();
    const targetStageId = roleMap.get(targetRole);
    if (!targetStageId) return false;

    const currentRole = contact.stage?.name
      ? inferFunnelRoleFromStageName(contact.stage.name)
      : null;

    if (!shouldAdvanceStage(currentRole, targetRole, force)) return false;
    if (contact.stageId === targetStageId) return false;

    const updateData: Prisma.ContactUpdateInput = {
      stage: { connect: { id: targetStageId } },
    };
    if (typeof value === 'number' && value > 0 && !(contact.value ?? 0)) {
      updateData.value = value;
    }

    await prisma.contact.update({
      where: { id: contact.id },
      data: updateData,
    });
    return true;
  } catch (err: unknown) {
    logger.warn('[CRM Pipeline] Erro ao avançar estágio do lead', {
      contactId: params.contactId,
      phone: params.phone,
      targetRole: params.targetRole,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}
