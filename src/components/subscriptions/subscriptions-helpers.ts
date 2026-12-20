import type {
  CampaignLead,
  Subscription,
  SubscriptionFormState,
  SubscriptionSort,
  SubscriptionTab,
} from '@/components/subscriptions/subscriptions-types';
import {
  formatDateBR,
  isPhoneLikeName,
} from '@/components/subscriptions/subscriptions-types';
import { getEffectiveSubscriptionStatus } from '@/lib/subscriptions-expiry';
import type { SubscriptionStatsSummary } from '@/components/subscriptions/SubscriptionsStatsBar';

export function buildSubscriptionPayload(form: SubscriptionFormState) {
  return {
    name: form.name.trim() || null,
    phone: form.phone,
    panel: form.panel,
    username: form.username,
    planName: form.planName || null,
    connections: form.connections ? Number(form.connections) : null,
    expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
    payUrl: form.payUrl || null,
    status: form.status,
    ...(form.preferredInstanceName !== undefined
      ? { preferredInstanceName: form.preferredInstanceName.trim() || null }
      : {}),
  };
}

export function isExpiringSoon(sub: Subscription, nowMs = Date.now()): boolean {
  if (sub.status !== 'active') return false;
  const diff = new Date(sub.expiresAt).getTime() - nowMs;
  return diff > 0 && diff <= 3 * 24 * 60 * 60 * 1000;
}

export function computeSubscriptionStats(
  subscriptions: Subscription[],
  campaignLeads: CampaignLead[]
): SubscriptionStatsSummary {
  const nowMs = Date.now();
  let active = 0;
  let expiringSoon = 0;
  let trial = 0;
  let expired = 0;
  let convertedFromCampaigns = 0;

  for (const s of subscriptions) {
    const effectiveStatus = getEffectiveSubscriptionStatus(
      s.status,
      s.expiresAt,
      nowMs
    );
    if (effectiveStatus === 'active') active++;
    else if (effectiveStatus === 'trial') trial++;
    else if (effectiveStatus === 'expired') expired++;

    if (isExpiringSoon(s, nowMs)) expiringSoon++;
    if (effectiveStatus === 'active' && s.campaignOrigin) {
      convertedFromCampaigns++;
    }
  }

  return {
    total: subscriptions.length,
    active,
    expiringSoon,
    trial,
    expired,
    pendingLeads: campaignLeads.length,
    convertedFromCampaigns,
  };
}

function matchesSearchQuery(sub: Subscription, q: string): boolean {
  if (!q) return true;
  return (
    sub.phone.includes(q) ||
    sub.username.toLowerCase().includes(q) ||
    (sub.planName || '').toLowerCase().includes(q) ||
    (sub.contact?.name || '').toLowerCase().includes(q) ||
    (sub.campaignOrigin?.campaignName || '').toLowerCase().includes(q)
  );
}

function matchesTab(
  sub: Subscription,
  tab: SubscriptionTab,
  nowMs: number
): boolean {
  if (tab === 'all') return true;
  if (tab === 'expiring') return isExpiringSoon(sub, nowMs);
  if (tab === 'disparos') return Boolean(sub.campaignOrigin);
  return (
    getEffectiveSubscriptionStatus(sub.status, sub.expiresAt, nowMs) === tab
  );
}

function matchesScreensFilter(
  sub: Subscription,
  screensFilter: string
): boolean {
  if (screensFilter === 'all') return true;
  if (screensFilter === '3+') return (sub.connections ?? 0) >= 3;
  return String(sub.connections ?? '') === screensFilter;
}

export function filterAndSortSubscriptions(params: {
  subscriptions: Subscription[];
  activeTab: SubscriptionTab;
  search: string;
  panelFilter: string;
  screensFilter: string;
  sortBy: SubscriptionSort;
}): Subscription[] {
  const nowMs = Date.now();
  const q = params.search.trim().toLowerCase();
  const filtered = params.subscriptions.filter((sub) => {
    if (!matchesTab(sub, params.activeTab, nowMs)) return false;
    if (params.panelFilter !== 'all' && sub.panel !== params.panelFilter) {
      return false;
    }
    if (!matchesScreensFilter(sub, params.screensFilter)) return false;
    return matchesSearchQuery(sub, q);
  });

  return [...filtered].sort((a, b) => {
    if (params.sortBy === 'recent') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (params.sortBy === 'name_asc') {
      const na = isPhoneLikeName(a.contact?.name)
        ? a.phone
        : a.contact?.name || '';
      const nb = isPhoneLikeName(b.contact?.name)
        ? b.phone
        : b.contact?.name || '';
      return na.localeCompare(nb, 'pt-BR');
    }
    if (params.sortBy === 'status') {
      return getEffectiveSubscriptionStatus(
        a.status,
        a.expiresAt,
        nowMs
      ).localeCompare(
        getEffectiveSubscriptionStatus(b.status, b.expiresAt, nowMs)
      );
    }
    return new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime();
  });
}

export function filterCampaignLeads(
  leads: CampaignLead[],
  search: string
): CampaignLead[] {
  const q = search.trim().toLowerCase();
  if (!q) return leads;
  return leads.filter(
    (l) =>
      l.phone.includes(q) ||
      (l.name || '').toLowerCase().includes(q) ||
      l.campaignName.toLowerCase().includes(q) ||
      (l.latestSubscription?.username || '').toLowerCase().includes(q)
  );
}

function escapeCsvCell(value: string): string {
  const clean = value.replace(/"/g, '""');
  return `"${clean}"`;
}

export function exportSubscriptionsToCsv(subscriptions: Subscription[]): void {
  const header = [
    'Nome',
    'Telefone',
    'Painel',
    'Usuario',
    'Plano',
    'Telas',
    'Vencimento',
    'Status',
    'Origem Disparo',
    'Link Pagamento',
  ];
  const rows = subscriptions.map((s) => [
    isPhoneLikeName(s.contact?.name) ? '' : s.contact?.name || '',
    s.phone,
    s.panel === 'painel_plus' ? 'Painel Plus' : 'SmartPlay',
    s.username,
    s.planName || '',
    s.connections != null ? String(s.connections) : '',
    formatDateBR(s.expiresAt),
    getEffectiveSubscriptionStatus(s.status, s.expiresAt),
    s.campaignOrigin?.campaignName || '',
    s.payUrl || '',
  ]);
  const csv = [header, ...rows]
    .map((line) => line.map(escapeCsvCell).join(';'))
    .join('\n');

  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `assinaturas-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
