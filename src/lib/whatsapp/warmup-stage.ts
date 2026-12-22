export type WarmupStageValue = 'FOUNDATION' | 'EXPANSION' | 'MATURED';

export const EXPANSION_PROGRESS_THRESHOLD = 50;

export interface WarmupStageItemRow {
  id: string;
  currentDay: number;
  totalDays: number;
  heatScore: number;
  status: string;
  continuousMode?: boolean;
  sourceInstance?: string;
  targetInstance?: string | null;
  targetPhone?: string;
  targetPhones?: string | null;
  instanceNames?: string[];
}

const STAGE_RANK: Record<WarmupStageValue, number> = {
  FOUNDATION: 0,
  EXPANSION: 1,
  MATURED: 2,
};

export function normalizeWarmupStage(
  stage: string | null | undefined
): WarmupStageValue {
  if (stage === 'MATURED' || stage === 'MATURE') return 'MATURED';
  if (stage === 'EXPANSION') return 'EXPANSION';
  return 'FOUNDATION';
}

export function isStageUpgrade(
  currentStage: string | null | undefined,
  nextStage: WarmupStageValue
): boolean {
  return STAGE_RANK[nextStage] > STAGE_RANK[normalizeWarmupStage(currentStage)];
}

function addTargetTokensToSet(
  targetPhone: string | undefined,
  targetPhones: string | null | undefined,
  contacts: Set<string>
): void {
  const raw = [targetPhone, ...(targetPhones ? targetPhones.split(',') : [])];
  for (const token of raw) {
    const clean = token?.trim();
    if (clean && clean !== 'STATUS') contacts.add(clean);
  }
}

function hasAnyContactMetadata(
  userCampaigns: WarmupStageItemRow[],
  userPools: WarmupStageItemRow[]
): boolean {
  return (
    userCampaigns.some(
      (c) =>
        c.targetPhone !== undefined ||
        c.targetPhones !== undefined ||
        c.targetInstance !== undefined
    ) || userPools.some((p) => Array.isArray(p.instanceNames))
  );
}

function collectCampaignContacts(
  userCampaigns: WarmupStageItemRow[],
  instanceName?: string
): {
  contacts: Set<string>;
  outgoingInstances: Set<string>;
  incomingInstances: Set<string>;
} {
  const contacts = new Set<string>();
  const outgoingInstances = new Set<string>();
  const incomingInstances = new Set<string>();

  for (const camp of userCampaigns) {
    const isIncoming =
      Boolean(instanceName) &&
      camp.targetInstance === instanceName &&
      camp.sourceInstance !== instanceName;

    if (isIncoming && camp.sourceInstance) {
      incomingInstances.add(camp.sourceInstance);
      continue;
    }

    const beforeCount = contacts.size;
    addTargetTokensToSet(camp.targetPhone, camp.targetPhones, contacts);
    if (camp.targetInstance && camp.targetInstance !== instanceName) {
      outgoingInstances.add(camp.targetInstance);
      if (contacts.size === beforeCount) {
        contacts.add(`inst:${camp.targetInstance}`);
      }
    }
  }

  return { contacts, outgoingInstances, incomingInstances };
}

export function countDistinctWarmupContacts(
  userCampaigns: WarmupStageItemRow[],
  userPools: WarmupStageItemRow[],
  instanceName?: string
): number {
  if (!hasAnyContactMetadata(userCampaigns, userPools)) {
    return userPools.length > 0 ? 2 : userCampaigns.length;
  }

  const { contacts, outgoingInstances, incomingInstances } =
    collectCampaignContacts(userCampaigns, instanceName);

  let extraPartnerCount = 0;
  for (const partner of incomingInstances) {
    if (!outgoingInstances.has(partner)) {
      outgoingInstances.add(partner);
      extraPartnerCount += 1;
    }
  }

  for (const pool of userPools) {
    for (const member of pool.instanceNames ?? []) {
      if (member !== instanceName && !outgoingInstances.has(member)) {
        outgoingInstances.add(member);
        extraPartnerCount += 1;
      }
    }
  }

  return contacts.size + extraPartnerCount;
}

export function resolveWarmupStage(params: {
  dbWarmupStage?: string | null;
  bestProgress: number;
  hasCompletedCycle: boolean;
  hasCompletedPool: boolean;
  distinctContacts: number;
}): WarmupStageValue {
  const current = normalizeWarmupStage(params.dbWarmupStage);
  if (current === 'MATURED') return 'MATURED';

  const canGraduateToMatured =
    params.hasCompletedCycle &&
    (params.distinctContacts >= 2 || params.hasCompletedPool);
  if (canGraduateToMatured) return 'MATURED';

  if (
    current === 'EXPANSION' ||
    params.bestProgress >= EXPANSION_PROGRESS_THRESHOLD ||
    params.hasCompletedCycle
  ) {
    return 'EXPANSION';
  }

  return 'FOUNDATION';
}
