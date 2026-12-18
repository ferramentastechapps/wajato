export interface CrmSubscriptionSummary {
  id: string;
  status: string;
  panel: string;
  username: string;
  planName: string | null;
  expiresAt: string;
  payUrl: string | null;
  expiryNoticeSentAt: string | null;
  feedbackSentAt: string | null;
}

export interface CrmContactSummary {
  campaignStatus: 'NONE' | 'SENT' | 'DELIVERED' | 'READ' | 'REPLIED';
  lastCampaignName: string | null;
  lastSentAt: string | null;
  lastRepliedAt: string | null;
  lastInboundText: string | null;
  lastInboundAt: string | null;
  subscription: CrmSubscriptionSummary | null;
}

export type FunnelQuickFilter =
  | 'ALL'
  | 'MESSAGE_SENT'
  | 'REPLIED'
  | 'TRIAL_ACTIVE'
  | 'TRIAL_EXPIRED'
  | 'SIGNED_UP';

export interface Contact {
  id: string;
  name: string | null;
  phone: string;
  tags: string[];
  value?: number | null;
  notes?: string | null;
  optOut?: boolean;
  preferredInstanceName?: string | null;
  createdAt?: string;
  updatedAt?: string;
  group?: { id: string; name: string } | null;
  company?: { id: string; name: string } | null;
  crmSummary?: CrmContactSummary;
}

export interface Stage {
  id: string;
  name: string;
  color: string;
  order: number;
  contacts: Contact[];
}

export interface PipelineMetrics {
  totalLeads: number;
  totalPipelineValue: number;
  totalWonValue: number;
  wonCount: number;
  unassignedCount: number;
}

export function formatCurrency(val = 0): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(val || 0);
}

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 13 && digits.startsWith('55')) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  return phone.startsWith('+') ? phone : `+${phone}`;
}

const AVATAR_PALETTE = [
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#f59e0b',
  '#10b981',
  '#3b82f6',
  '#06b6d4',
  '#14b8a6',
];

export function getAvatarBg(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

export function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
}
