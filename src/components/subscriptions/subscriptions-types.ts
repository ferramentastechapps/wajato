export interface CampaignOrigin {
  campaignId: string;
  campaignName: string;
  sentAt: string | null;
  repliedAt: string | null;
}

export interface SubscriptionContactInfo {
  id: string;
  name?: string | null;
  phone: string;
  companyId?: string | null;
  optOut?: boolean;
  preferredInstanceName?: string | null;
}

export interface SubscriptionInstanceOption {
  name: string;
  status: string;
  isOfficial: boolean;
}

export interface Subscription {
  id: string;
  phone: string;
  panel: string;
  username: string;
  planName?: string | null;
  connections?: number | null;
  expiresAt: string;
  payUrl?: string | null;
  status: string;
  warnedAt?: string | null;
  contact?: SubscriptionContactInfo | null;
  campaignOrigin?: CampaignOrigin | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignLeadSubscription {
  id: string;
  status: string;
  panel: string;
  username: string;
  planName?: string | null;
  connections?: number | null;
  expiresAt: string;
  payUrl?: string | null;
}

export interface CampaignLead {
  contactId: string;
  name?: string | null;
  phone: string;
  notes?: string | null;
  tags: string[];
  stage?: { id: string; name: string; color: string } | null;
  campaignId: string;
  campaignName: string;
  sentAt: string | null;
  repliedAt: string | null;
  latestSubscription: CampaignLeadSubscription | null;
}

export interface SubscriptionFormState {
  name: string;
  phone: string;
  panel: string;
  username: string;
  durationPreset: string;
  planName: string;
  connections: string;
  expiresAt: string;
  payUrl: string;
  status: string;
  preferredInstanceName?: string;
  campaignHint?: string;
}

export type SubscriptionTab =
  'all' | 'active' | 'expiring' | 'trial' | 'expired' | 'disparos';

export type SubscriptionSort = 'expiry_asc' | 'recent' | 'name_asc' | 'status';

export interface DurationOption {
  key: string;
  label: string;
  months?: number;
  hours?: number;
}

export const PAID_DURATION_OPTIONS: DurationOption[] = [
  { key: '1m', label: '1 mês', months: 1 },
  { key: '3m', label: '3 meses', months: 3 },
  { key: '6m', label: '6 meses', months: 6 },
  { key: '12m', label: '12 meses', months: 12 },
];

export const TRIAL_DURATION_OPTIONS: DurationOption[] = [
  { key: '1h', label: '1 hora', hours: 1 },
  { key: '3h', label: '3 horas', hours: 3 },
  { key: '6h', label: '6 horas', hours: 6 },
  { key: '24h', label: '24 horas', hours: 24 },
];

export const SCREEN_OPTIONS = [1, 2, 3, 4] as const;

export const PLAN_OPTIONS = [
  { months: 1, label: '1 mês' },
  { months: 3, label: '3 meses' },
  { months: 6, label: '6 meses' },
  { months: 12, label: '12 meses' },
];

export const STATUS_LABELS: Record<string, string> = {
  trial: 'Teste',
  active: 'Ativo',
  expired: 'Vencido',
};

export const STATUS_BADGE: Record<string, string> = {
  trial: 'badge badge-info',
  active: 'badge badge-success',
  expired: 'badge badge-error',
};

export function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function addMonthsSafe(base: Date, months: number): Date {
  const d = new Date(base);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) d.setDate(0);
  return d;
}

export function computeExpiresAtFromPreset(
  presetKey: string,
  baseDate = new Date()
): string {
  const all = [...PAID_DURATION_OPTIONS, ...TRIAL_DURATION_OPTIONS];
  const opt = all.find((o) => o.key === presetKey);
  if (!opt) return '';
  if (opt.months) {
    return toDatetimeLocal(addMonthsSafe(baseDate, opt.months).toISOString());
  }
  if (opt.hours) {
    const next = new Date(baseDate.getTime() + opt.hours * 60 * 60 * 1000);
    return toDatetimeLocal(next.toISOString());
  }
  return '';
}

export function buildPlanLabel(
  presetKey: string,
  connectionsStr: string
): string {
  const all = [...PAID_DURATION_OPTIONS, ...TRIAL_DURATION_OPTIONS];
  const opt = all.find((o) => o.key === presetKey);
  const conns = Number(connectionsStr);
  const screenText =
    Number.isFinite(conns) && conns >= 1
      ? `${conns} ${conns === 1 ? 'tela' : 'telas'}`
      : '';
  if (!opt) return screenText;
  return screenText ? `${opt.label} — ${screenText}` : opt.label;
}

export function createDefaultManualForm(): SubscriptionFormState {
  return {
    name: '',
    phone: '',
    panel: 'painel_plus',
    username: '',
    durationPreset: '1m',
    planName: buildPlanLabel('1m', '1'),
    connections: '1',
    expiresAt: computeExpiresAtFromPreset('1m'),
    payUrl: '',
    status: 'active',
    preferredInstanceName: '',
  };
}

export function formatDateBR(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTimeBR(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '—';
  const local =
    digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return raw;
}

export function isPhoneLikeName(name?: string | null): boolean {
  if (!name || !name.trim()) return true;
  const trimmed = name.trim();
  if (/^\+?\d[\d\s()-]{6,}$/.test(trimmed)) return true;
  return false;
}

export function getExpiryBadge(
  expiresAtIso: string,
  status: string
): { text: string; color: string } | null {
  const target = new Date(expiresAtIso).getTime();
  if (isNaN(target)) return null;
  const diffMs = target - Date.now();
  const diffHours = Math.round(diffMs / (60 * 60 * 1000));
  const diffDays = Math.ceil(diffMs / (24 * 60 * 60 * 1000));

  if (diffMs <= 0) {
    const daysAgo = Math.abs(Math.floor(diffMs / (24 * 60 * 60 * 1000)));
    return {
      text: daysAgo === 0 ? 'Venceu hoje' : `Venceu há ${daysAgo}d`,
      color: '#ef4444',
    };
  }
  if (status === 'trial' && diffHours < 48) {
    return {
      text: diffHours <= 1 ? 'Menos de 1h' : `Em ${diffHours}h`,
      color: diffHours <= 2 ? '#f59e0b' : '#60a5fa',
    };
  }
  if (diffDays <= 1) return { text: 'Vence hoje', color: '#f59e0b' };
  if (diffDays <= 3) return { text: `Em ${diffDays} dias`, color: '#f59e0b' };
  return { text: `Em ${diffDays} dias`, color: '#94a3b8' };
}

export function formatPlanParts(
  planName?: string | null,
  connections?: number | null
): { title: string; screens: string | null } {
  const cleanTitle = (planName || '').trim() || 'Plano personalizado';
  const screens =
    connections && connections > 0
      ? `${connections} ${connections === 1 ? 'tela' : 'telas'}`
      : null;
  return { title: cleanTitle, screens };
}
