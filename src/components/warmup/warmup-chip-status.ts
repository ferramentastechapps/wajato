import type { WarmupCampaign, WhatsAppInst } from './warmup-page-types';

export interface OfflineChipInfo {
  name: string;
  status: string | undefined;
}

export interface CampaignConnectivity {
  canResume: boolean;
  offlineChips: OfflineChipInfo[];
  badgeLabel: string;
  tooltip: string;
}

function formatOfflineChipLabel(chips: OfflineChipInfo[]): string {
  if (chips.length === 0) return '';
  if (chips.length === 1) {
    const [only] = chips;
    return only.status === 'INITIALIZING'
      ? `● ${only.name} conectando`
      : `● ${only.name} offline`;
  }
  return `● ${chips.map((c) => c.name).join(' e ')} offline`;
}

/**
 * Checks whether both chips required for a warmup conversation are CONNECTED.
 * Group campaigns or external target phones (no targetInstance) only require sourceInstance.
 */
export function getCampaignChipConnectivity(
  camp: Pick<WarmupCampaign, 'sourceInstance' | 'isGroup'> & {
    targetInstance?: string | null;
  },
  instances: WhatsAppInst[]
): CampaignConnectivity {
  const byName = new Map(instances.map((inst) => [inst.name, inst]));
  const offlineChips: OfflineChipInfo[] = [];

  const sourceInst = byName.get(camp.sourceInstance);
  if (sourceInst?.status !== 'CONNECTED') {
    offlineChips.push({
      name: camp.sourceInstance,
      status: sourceInst?.status,
    });
  }

  const targetName = camp.targetInstance?.trim();
  if (targetName && !camp.isGroup && targetName !== camp.sourceInstance) {
    const targetInst = byName.get(targetName);
    if (targetInst?.status !== 'CONNECTED') {
      offlineChips.push({
        name: targetName,
        status: targetInst?.status,
      });
    }
  }

  if (offlineChips.length === 0) {
    return {
      canResume: true,
      offlineChips: [],
      badgeLabel: '',
      tooltip: '',
    };
  }

  const names = offlineChips.map((c) => c.name).join(' e ');
  return {
    canResume: false,
    offlineChips,
    badgeLabel: formatOfflineChipLabel(offlineChips),
    tooltip: `Chip offline (${names}) — conecte em Conexões para retomar o aquecimento.`,
  };
}
