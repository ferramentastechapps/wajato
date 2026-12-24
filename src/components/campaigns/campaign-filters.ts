import type { CampaignItem } from './campaigns-types';

export type CampaignStatusFilter =
  | 'ALL'
  | 'SENDING'
  | 'AWAITING_REPLIES'
  | 'PAUSED'
  | 'SCHEDULED'
  | 'DRAFT'
  | 'COMPLETED'
  | 'CANCELLED';

export interface CampaignFilterOption {
  value: CampaignStatusFilter;
  label: string;
  accent: string;
}

export const CAMPAIGN_FILTER_OPTIONS: CampaignFilterOption[] = [
  { value: 'ALL', label: 'Todas', accent: '#3b82f6' },
  { value: 'SENDING', label: 'Enviando', accent: '#10b981' },
  {
    value: 'AWAITING_REPLIES',
    label: 'Aguardando Respostas',
    accent: '#38bdf8',
  },
  { value: 'PAUSED', label: 'Pausadas', accent: '#f59e0b' },
  { value: 'SCHEDULED', label: 'Agendadas', accent: '#818cf8' },
  { value: 'DRAFT', label: 'Rascunhos', accent: '#94a3b8' },
  { value: 'COMPLETED', label: 'Concluídas', accent: '#22c55e' },
  { value: 'CANCELLED', label: 'Canceladas', accent: '#ef4444' },
];

/** Indica campanha em SENDING cuja fila inicial zerou e só aguarda respostas de gancho. */
export function isAwaitingRepliesOnly(camp: CampaignItem): boolean {
  return (
    camp.status === 'SENDING' &&
    camp.stats.pending === 0 &&
    (camp.stats.awaitingReply ?? 0) > 0
  );
}

/** Classifica a campanha no tipo exibido na tela para filtragem e contagem. */
export function getCampaignDisplayType(
  camp: CampaignItem
): Exclude<CampaignStatusFilter, 'ALL'> {
  if (isAwaitingRepliesOnly(camp)) return 'AWAITING_REPLIES';
  if (camp.status === 'SENDING' || camp.status === 'QUEUED') return 'SENDING';
  if (camp.status === 'PAUSED') return 'PAUSED';
  if (camp.status === 'COMPLETED') return 'COMPLETED';
  if (camp.status === 'CANCELLED') return 'CANCELLED';
  if (camp.status === 'DRAFT' && camp.scheduledAt) return 'SCHEDULED';
  return 'DRAFT';
}

/** Filtra campanhas por tipo de status e termo de busca. */
export function filterCampaigns(
  campaigns: CampaignItem[],
  statusFilter: CampaignStatusFilter,
  search: string
): CampaignItem[] {
  const query = search.trim().toLowerCase();
  return campaigns.filter((camp) => {
    if (
      statusFilter !== 'ALL' &&
      getCampaignDisplayType(camp) !== statusFilter
    ) {
      return false;
    }
    if (!query) return true;
    const haystack = [
      camp.name,
      camp.template?.name,
      camp.group?.name,
      camp.segment?.name,
      camp.company?.name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

/** Calcula a quantidade de campanhas em cada categoria de filtro. */
export function countCampaignsByType(
  campaigns: CampaignItem[]
): Record<CampaignStatusFilter, number> {
  const counts: Record<CampaignStatusFilter, number> = {
    ALL: campaigns.length,
    SENDING: 0,
    AWAITING_REPLIES: 0,
    PAUSED: 0,
    SCHEDULED: 0,
    DRAFT: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  };
  for (const camp of campaigns) {
    counts[getCampaignDisplayType(camp)] += 1;
  }
  return counts;
}
