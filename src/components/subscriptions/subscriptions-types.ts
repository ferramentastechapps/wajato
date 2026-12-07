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
  contact?: { id: string; name?: string | null; phone: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionFormState {
  phone: string;
  panel: string;
  username: string;
  planName: string;
  connections: string;
  expiresAt: string;
  payUrl: string;
  status: string;
}

export const EMPTY_SUBSCRIPTION_FORM: SubscriptionFormState = {
  phone: '',
  panel: 'painel_plus',
  username: '',
  planName: '',
  connections: '',
  expiresAt: '',
  payUrl: '',
  status: 'active',
};

export const STATUS_LABELS: Record<string, string> = {
  trial: 'Teste',
  active: 'Ativo',
  expired: 'Vencido',
};

export const STATUS_BADGE: Record<string, string> = {
  trial: 'badge',
  active: 'badge badge-success',
  expired: 'badge badge-error',
};

export const PLAN_OPTIONS = [
  { months: 1, label: '1 mês' },
  { months: 3, label: '3 meses' },
  { months: 6, label: '6 meses' },
  { months: 12, label: '12 meses' },
];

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

export function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
