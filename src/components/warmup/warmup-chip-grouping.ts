import { matchBrazilianPhoneLoose } from '@/lib/chat-phone';
import {
  EXPANSION_PROGRESS_THRESHOLD,
  normalizeWarmupStage,
} from '@/lib/whatsapp/instances-protection';
import type { WarmupCampaign, WhatsAppInst } from './warmup-page-types';

export interface ChipConversationRow {
  campaign: WarmupCampaign;
  role: 'OWNER' | 'PARTNER';
  partnerChipNames: string[];
  isBaseContact: boolean;
}

export interface ChipGroupSummary {
  rows: ChipConversationRow[];
  connectedPartnerChips: string[];
  ownCount: number;
  partnerCount: number;
  runningCount: number;
  pausedCount: number;
}

const WARMING_STATUSES = new Set<WarmupCampaign['status']>([
  'RUNNING',
  'PAUSED',
]);

function extractTargetTokens(camp: WarmupCampaign): string[] {
  const raw = [
    camp.targetPhone,
    ...(camp.targetPhones ? camp.targetPhones.split(',') : []),
  ];
  return raw
    .map((token) => token.trim())
    .filter((token) => Boolean(token) && token !== 'STATUS');
}

function findConnectedChipsInTokens(
  tokens: string[],
  connectedInstances: WhatsAppInst[],
  excludeName: string
): string[] {
  const matched = new Set<string>();
  for (const token of tokens) {
    if (token.includes('@')) continue;
    const chip = connectedInstances.find(
      (inst) =>
        inst.name !== excludeName &&
        inst.phone &&
        matchBrazilianPhoneLoose(inst.phone, token)
    );
    if (chip) matched.add(chip.name);
  }
  return Array.from(matched);
}

export function resolveOutboundPartnerChips(
  camp: WarmupCampaign,
  connectedInstances: WhatsAppInst[],
  connectedByName: Map<string, WhatsAppInst>
): string[] {
  const partners = new Set<string>();
  if (
    camp.targetInstance &&
    camp.targetInstance !== camp.sourceInstance &&
    connectedByName.has(camp.targetInstance)
  ) {
    partners.add(camp.targetInstance);
  }
  const tokens = extractTargetTokens(camp);
  for (const name of findConnectedChipsInTokens(
    tokens,
    connectedInstances,
    camp.sourceInstance
  )) {
    partners.add(name);
  }
  return Array.from(partners);
}

function campaignTargetsChip(
  camp: WarmupCampaign,
  chip: WhatsAppInst
): boolean {
  if (camp.targetInstance === chip.name) return true;
  if (!chip.phone) return false;
  const chipPhone = chip.phone;
  return extractTargetTokens(camp).some(
    (token) =>
      !token.includes('@') && matchBrazilianPhoneLoose(chipPhone, token)
  );
}

function isWarmingPartnerCampaign(
  camp: WarmupCampaign,
  chip: WhatsAppInst,
  connectedByName: Map<string, WhatsAppInst>
): boolean {
  if (camp.sourceInstance === chip.name) return false;
  if (!WARMING_STATUSES.has(camp.status)) return false;
  if (!connectedByName.has(camp.sourceInstance)) return false;
  return campaignTargetsChip(camp, chip);
}

function statusSortRank(status: WarmupCampaign['status']): number {
  if (status === 'RUNNING') return 0;
  if (status === 'PAUSED') return 1;
  if (status === 'COMPLETED') return 2;
  return 3;
}

export function buildChipGroupSummary(params: {
  instanceName: string;
  ownCampaigns: WarmupCampaign[];
  allCampaigns: WarmupCampaign[];
  instances: WhatsAppInst[];
}): ChipGroupSummary {
  const { instanceName, ownCampaigns, allCampaigns, instances } = params;
  const connectedInstances = instances.filter((i) => i.status === 'CONNECTED');
  const connectedByName = new Map(
    connectedInstances.map((inst) => [inst.name, inst])
  );
  const currentInst = connectedByName.get(instanceName);

  const ownRows: ChipConversationRow[] = ownCampaigns.map((camp, idx) => ({
    campaign: camp,
    role: 'OWNER',
    partnerChipNames: resolveOutboundPartnerChips(
      camp,
      connectedInstances,
      connectedByName
    ),
    isBaseContact: idx === 0,
  }));

  const partnerRows: ChipConversationRow[] = currentInst
    ? allCampaigns
        .filter((camp) =>
          isWarmingPartnerCampaign(camp, currentInst, connectedByName)
        )
        .map((camp) => ({
          campaign: camp,
          role: 'PARTNER' as const,
          partnerChipNames: [camp.sourceInstance],
          isBaseContact: false,
        }))
    : [];

  const rows = [...ownRows, ...partnerRows].sort((a, b) => {
    const statusDiff =
      statusSortRank(a.campaign.status) - statusSortRank(b.campaign.status);
    if (statusDiff !== 0) return statusDiff;
    if (a.role !== b.role) return a.role === 'OWNER' ? -1 : 1;
    return 0;
  });

  const connectedPartnerChips = Array.from(
    new Set(
      rows
        .filter((row) => WARMING_STATUSES.has(row.campaign.status))
        .flatMap((row) => row.partnerChipNames)
    )
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return {
    rows,
    connectedPartnerChips,
    ownCount: ownRows.length,
    partnerCount: partnerRows.length,
    runningCount: rows.filter((r) => r.campaign.status === 'RUNNING').length,
    pausedCount: rows.filter((r) => r.campaign.status === 'PAUSED').length,
  };
}

export interface ChipStageMetrics {
  baseLimit: number;
  dailyLimitToday: number;
  chipTotalMsgsToday: number;
  coldRemaining: number;
  currentStage: 'FOUNDATION' | 'EXPANSION' | 'MATURED';
  distinctContacts: number;
  realChipHeat: number;
}

function resolveStage(
  inst: WhatsAppInst | undefined,
  hasCompletedFoundation: boolean,
  bestProgress: number,
  distinctContacts: number
): 'FOUNDATION' | 'EXPANSION' | 'MATURED' {
  const dbStage = inst?.warmupStage
    ? normalizeWarmupStage(inst.warmupStage)
    : undefined;
  if (
    dbStage === 'MATURED' ||
    (hasCompletedFoundation && distinctContacts >= 2)
  ) {
    return 'MATURED';
  }
  if (
    dbStage === 'EXPANSION' ||
    hasCompletedFoundation ||
    bestProgress >= EXPANSION_PROGRESS_THRESHOLD
  ) {
    return 'EXPANSION';
  }
  return 'FOUNDATION';
}

function resolveStageHeat(
  currentStage: 'FOUNDATION' | 'EXPANSION' | 'MATURED',
  chipAvgHeat: number,
  distinctContacts: number
): number {
  if (currentStage === 'FOUNDATION') return Math.min(75, chipAvgHeat);
  if (currentStage === 'EXPANSION') {
    return Math.min(95, Math.max(75, 75 + (distinctContacts - 1) * 8));
  }
  return 100;
}

export function computeChipStageMetrics(
  ownCampaigns: WarmupCampaign[],
  inst: WhatsAppInst | undefined
): ChipStageMetrics {
  const chipCampaignsSentToday = ownCampaigns.reduce(
    (acc, c) => acc + (c.msgsSentToday || 0),
    0
  );
  const chipAvgHeat =
    ownCampaigns.length > 0
      ? Math.round(
          ownCampaigns.reduce((acc, c) => acc + c.heatScore, 0) /
            ownCampaigns.length
        )
      : 0;

  const baseLimit = inst?.maxDailyLimit || 200;
  const dailyLimitToday = inst?.dailyLimitToday || baseLimit;
  const chipTotalMsgsToday = Math.max(
    inst?.dailyMsgCount || 0,
    chipCampaignsSentToday
  );
  const coldRemaining = Math.max(0, dailyLimitToday - chipTotalMsgsToday);
  const hasCompletedFoundation = ownCampaigns.some(
    (c) => c.currentDay >= c.totalDays
  );
  const bestProgress = ownCampaigns.reduce((max, c) => {
    if (!c.totalDays) return max;
    const pct = Math.min(
      100,
      Math.round((Math.min(c.currentDay, c.totalDays) / c.totalDays) * 100)
    );
    return Math.max(max, pct);
  }, 0);
  const distinctContacts = new Set(
    ownCampaigns.flatMap((c) => extractTargetTokens(c))
  ).size;
  const currentStage = resolveStage(
    inst,
    hasCompletedFoundation,
    bestProgress,
    distinctContacts
  );

  return {
    baseLimit,
    dailyLimitToday,
    chipTotalMsgsToday,
    coldRemaining,
    currentStage,
    distinctContacts,
    realChipHeat: resolveStageHeat(currentStage, chipAvgHeat, distinctContacts),
  };
}
