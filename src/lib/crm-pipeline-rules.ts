import { isPaidSubscriptionExpired } from './subscriptions-expiry';

export type FunnelRole =
  | 'NEW_LEAD'
  | 'MESSAGE_SENT'
  | 'REPLIED'
  | 'TRIAL_GENERATED'
  | 'RECOVERY_REMARKETING'
  | 'SIGNED_UP'
  | 'LOST';

export interface StandardStageSpec {
  role: FunnelRole;
  name: string;
  color: string;
  order: number;
}

export const STANDARD_FUNNEL_STAGES: StandardStageSpec[] = [
  { role: 'NEW_LEAD', name: 'Novos Leads', color: '#3b82f6', order: 0 },
  {
    role: 'MESSAGE_SENT',
    name: 'Recebeu Mensagem',
    color: '#0ea5e9',
    order: 1,
  },
  { role: 'REPLIED', name: 'Respondeu', color: '#f59e0b', order: 2 },
  {
    role: 'TRIAL_GENERATED',
    name: 'Teste Gerado',
    color: '#8b5cf6',
    order: 3,
  },
  {
    role: 'RECOVERY_REMARKETING',
    name: 'Recuperação / Remarketing',
    color: '#f97316',
    order: 4,
  },
  { role: 'SIGNED_UP', name: 'Assinou / Ganho', color: '#10b981', order: 5 },
  { role: 'LOST', name: 'Perdido / Opt-out', color: '#ef4444', order: 6 },
];

export const LEGACY_STAGE_UPGRADE_MAP: Record<
  string,
  { name: string; color: string; order: number }
> = {
  'Novos Leads': { name: 'Novos Leads', color: '#3b82f6', order: 0 },
  'Primeiro Contato': {
    name: 'Recebeu Mensagem',
    color: '#0ea5e9',
    order: 1,
  },
  Apresentação: { name: 'Respondeu', color: '#f59e0b', order: 2 },
  Negociação: { name: 'Teste Gerado', color: '#8b5cf6', order: 3 },
  'Fechado / Ganho': { name: 'Assinou / Ganho', color: '#10b981', order: 5 },
  Perdido: { name: 'Perdido / Opt-out', color: '#ef4444', order: 6 },
};

const ROLE_PATTERNS: Array<{ role: FunnelRole; patterns: string[] }> = [
  {
    role: 'SIGNED_UP',
    patterns: ['assinou', 'ganho', 'fechado', 'convertido', 'assinante'],
  },
  {
    role: 'LOST',
    patterns: ['perdido', 'opt-out', 'optout', 'sem whatsapp', 'descartado'],
  },
  {
    role: 'RECOVERY_REMARKETING',
    patterns: [
      'recuperação',
      'recuperacao',
      'remarketing',
      'repescagem',
      'expirado',
    ],
  },
  {
    role: 'TRIAL_GENERATED',
    patterns: ['teste gerado', 'teste', 'trial', 'negociação', 'negociacao'],
  },
  {
    role: 'REPLIED',
    patterns: [
      'respondeu',
      'atendimento',
      'apresentação',
      'apresentacao',
      'conversa',
    ],
  },
  {
    role: 'MESSAGE_SENT',
    patterns: [
      'recebeu mensagem',
      'recebeu',
      'mensagem enviada',
      'primeiro contato',
      'disparo',
      'contatado',
    ],
  },
  {
    role: 'NEW_LEAD',
    patterns: ['novos leads', 'novo lead', 'novo', 'entrada'],
  },
];

export function inferFunnelRoleFromStageName(name: string): FunnelRole | null {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return null;
  for (const entry of ROLE_PATTERNS) {
    if (entry.patterns.some((p) => normalized.includes(p))) {
      return entry.role;
    }
  }
  return null;
}

const PROGRESSION_RANK: Record<FunnelRole, number> = {
  NEW_LEAD: 0,
  MESSAGE_SENT: 1,
  REPLIED: 2,
  TRIAL_GENERATED: 3,
  RECOVERY_REMARKETING: 4,
  SIGNED_UP: 5,
  LOST: 6,
};

export function shouldAdvanceStage(
  currentRole: FunnelRole | null,
  targetRole: FunnelRole,
  force = false
): boolean {
  if (force) return currentRole !== targetRole;
  if (currentRole === targetRole) return false;
  if (targetRole === 'SIGNED_UP') return true;
  if (currentRole === 'SIGNED_UP') return false;
  if (targetRole === 'LOST') return true;
  if (currentRole === 'LOST') return false;
  if (currentRole === null) return true;
  if (
    currentRole === 'RECOVERY_REMARKETING' &&
    targetRole === 'TRIAL_GENERATED'
  ) {
    return true;
  }
  return PROGRESSION_RANK[targetRole] > PROGRESSION_RANK[currentRole];
}

export interface ContactFunnelSignals {
  optOut: boolean;
  tags: string[];
  notes: string | null;
  updatedAt?: Date | string | null;
  subscriptions: Array<{
    status: string;
    expiresAt: Date | string;
    expiryNoticeSentAt?: Date | string | null;
    feedbackSentAt?: Date | string | null;
  }>;
  hasInboundReply: boolean;
  hasOutboundMessage: boolean;
  now?: Date;
}

const LOGIN_NOTE_RE = /login\s+(painel\s+plus|smartplay|sigma)\s*:/i;

function classifyTrialFromLegacyMarkers(
  tags: string[],
  notes: string | null,
  updatedAt: Date | string | null | undefined,
  now: Date
): FunnelRole | null {
  const hasTrialMarker =
    tags.includes('teste-gerado') ||
    tags.some((t) => t.startsWith('app-')) ||
    Boolean(notes && LOGIN_NOTE_RE.test(notes));
  if (!hasTrialMarker) return null;

  if (updatedAt) {
    const updatedMs = new Date(updatedAt).getTime();
    if (!Number.isNaN(updatedMs) && now.getTime() - updatedMs > 86_400_000) {
      return 'RECOVERY_REMARKETING';
    }
  }
  return 'TRIAL_GENERATED';
}

export function classifyContactFunnelRole(
  signals: ContactFunnelSignals
): FunnelRole {
  const now = signals.now ?? new Date();
  const tags = signals.tags || [];
  if (
    signals.optOut ||
    tags.includes('opt-out') ||
    tags.includes('sem-whatsapp')
  ) {
    return 'LOST';
  }

  if (
    signals.subscriptions.some(
      (s) =>
        s.status === 'active' &&
        !isPaidSubscriptionExpired(s.status, s.expiresAt, now.getTime())
    )
  ) {
    return 'SIGNED_UP';
  }

  const trialSub = signals.subscriptions.find(
    (s) =>
      s.status === 'trial' ||
      s.status === 'expired' ||
      isPaidSubscriptionExpired(s.status, s.expiresAt, now.getTime())
  );
  if (trialSub) {
    const expiresMs = new Date(trialSub.expiresAt).getTime();
    const isExpired =
      trialSub.status === 'expired' ||
      isPaidSubscriptionExpired(
        trialSub.status,
        trialSub.expiresAt,
        now.getTime()
      ) ||
      (!Number.isNaN(expiresMs) && expiresMs <= now.getTime()) ||
      Boolean(trialSub.expiryNoticeSentAt) ||
      Boolean(trialSub.feedbackSentAt);
    return isExpired ? 'RECOVERY_REMARKETING' : 'TRIAL_GENERATED';
  }

  const legacyTrialRole = classifyTrialFromLegacyMarkers(
    tags,
    signals.notes,
    signals.updatedAt,
    now
  );
  if (legacyTrialRole) return legacyTrialRole;

  if (signals.hasInboundReply) return 'REPLIED';
  if (signals.hasOutboundMessage) return 'MESSAGE_SENT';
  return 'NEW_LEAD';
}
