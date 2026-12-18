export interface Contact {
  id: string;
  name: string | null;
  phone: string;
  tags: string[];
  groupId: string | null;
  optOut: boolean;
  optOutAt?: string | null;
  notes?: string | null;
  preferredInstanceName?: string | null;
  group?: { id: string; name: string };
}

export interface PhoneCheckResult {
  exists: boolean;
  contact?: {
    id: string;
    name: string | null;
    optOut: boolean;
    optOutAt?: string | null;
    group?: { id: string; name: string } | null;
    tags?: string[];
    createdAt?: string;
  };
}

export interface ContactGroup {
  id: string;
  name: string;
  description: string | null;
  _count?: { contacts: number };
}

export interface WAInstance {
  name: string;
  status: string;
}

export interface WAGroup {
  id: string;
  subject: string;
  desc: string | null;
  size: number | null;
}

export interface DuplicateGroup {
  name: string;
  contacts: Contact[];
}

export interface ContactStats {
  total: number;
  active: number;
  optOut: number;
}

export interface ContactLogItem {
  id: string;
  status: string;
  sentAt?: string;
  campaign?: { name?: string };
}

const PALETTE = [
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#f59e0b',
  '#10b981',
  '#3b82f6',
  '#ef4444',
  '#14b8a6',
  '#f97316',
  '#a855f7',
  '#06b6d4',
  '#84cc16',
];

export function hashColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export function initials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() || '?';
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'agora';
  if (mins < 60) return `${mins}min atrás`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h atrás`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d atrás`;
  return new Date(dateStr).toLocaleDateString('pt-BR');
}
