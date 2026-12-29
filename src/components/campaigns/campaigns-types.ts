export interface CampaignItem {
  id: string;
  name: string;
  status: 'DRAFT' | 'QUEUED' | 'SENDING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  delayMin: number;
  delayMax: number;
  batchSize?: number;
  batchCooldown?: number;
  startHour?: number;
  endHour?: number;
  allowedDays?: number[];
  saturdayStartHour?: number | null;
  saturdayEndHour?: number | null;
  sundayStartHour?: number | null;
  sundayEndHour?: number | null;
  instanceMode?: string;
  instanceNames?: string[];
  messageVariants?: string[];
  groupId?: string | null;
  segmentId?: string | null;
  companyId?: string | null;
  group?: { id: string; name: string } | null;
  segment?: { id: string; name: string } | null;
  company?: { id: string; name: string; segment?: string | null } | null;
  template: {
    id: string;
    name: string;
    enableHook?: boolean;
    hookMode?: 'ON_REPLY' | 'DELAY' | string | null;
  };
  stats: {
    total: number;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    pending: number;
    awaitingReply?: number;
  };
  createdAt: string;
  scheduledAt?: string | null;
}

export interface CampaignGroupOption {
  id: string;
  name: string;
  _count?: { contacts: number };
}

export interface CampaignInstanceOption {
  name: string;
  phone?: string | null;
  status: string;
  healthScore: number;
  warmupProgress?: number;
  activeWarmupType?: string;
  isMatured?: boolean;
  allowCampaigns?: boolean;
}

export interface CampaignTemplateOption {
  id: string;
  name: string;
  body: string;
  imageUrl?: string | null;
  enableHook?: boolean;
  hookMessage?: string | null;
  hookVariants?: string[];
  hookMode?: 'ON_REPLY' | 'DELAY';
  hookDelay?: number;
  bodyVariants?: string[];
}

export interface CampaignCompanyOption {
  id: string;
  name: string;
  segment?: string | null;
  isDefault: boolean;
}

export interface CampaignSegmentOption {
  id: string;
  name: string;
}

export type HourPresetId = 'business' | 'expanded' | 'wide' | 'all' | 'custom';

export const DELAY_PRESETS = [
  { id: 'safe', label: '🛡️ Muito Seguro', min: 600, max: 1200 }, // 10-20 min
  { id: 'medium', label: '⚖️ Balanceado', min: 300, max: 600 }, // 5-10 min
  { id: 'fast', label: '⚡ Rápido', min: 120, max: 300 }, // 2-5 min
  { id: 'custom', label: '⚙️ Manual', min: 300, max: 600 },
];

export const BATCH_PRESETS = [
  { label: 'Desativado', size: 0, cooldown: 0 },
  { label: 'A cada 20 msgs → 10min', size: 20, cooldown: 600 },
  { label: 'A cada 30 msgs → 12min', size: 30, cooldown: 720 },
  { label: 'A cada 50 msgs → 15min', size: 50, cooldown: 900 },
];

export function parseSpintax(text: string): string {
  let result = text;
  const pattern = /\{([^{}]+)\}/;
  let match;
  let safety = 0;
  while ((match = pattern.exec(result)) !== null && safety++ < 100) {
    const options = match[1].split('|');
    result = result.replace(
      match[0],
      options[Math.floor(Math.random() * options.length)]
    );
  }
  return result;
}

export function computeCampaignRisk(
  delayMin: number,
  delayMax: number,
  batchSize: number
) {
  let s = 0;
  if (delayMin < 10) s += 3;
  else if (delayMin < 20) s += 1;
  if (delayMax < 30) s += 2;
  if (batchSize === 0) s += 1;
  const risk = Math.min(s, 5);
  const riskColor = risk <= 1 ? '#10b981' : risk <= 3 ? '#f59e0b' : '#ef4444';
  const riskLabel =
    risk <= 1
      ? 'Muito Seguro'
      : risk <= 2
        ? 'Seguro'
        : risk <= 3
          ? 'Moderado'
          : risk <= 4
            ? 'Arriscado'
            : 'Perigoso';
  return { risk, riskColor, riskLabel };
}

export function estimateCampaignDuration(
  contactsCount: number,
  delayMin: number,
  delayMax: number,
  batchSize: number,
  batchCooldown: number
) {
  if (contactsCount === 0) return null;
  const avgSec = (delayMin + delayMax) / 2;
  let totalSec = contactsCount * avgSec;
  if (batchSize > 0) {
    const batches = Math.floor(contactsCount / batchSize);
    totalSec += batches * batchCooldown;
  }
  const fmt = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };
  return { min: fmt(totalSec * 0.9), max: fmt(totalSec * 1.1) };
}

/** Horário próprio de sábado/domingo; nulo = usa o horário normal. */
export interface WeekendHours {
  saturdayStartHour: number | null;
  saturdayEndHour: number | null;
  sundayStartHour: number | null;
  sundayEndHour: number | null;
}

export const EMPTY_WEEKEND_HOURS: WeekendHours = {
  saturdayStartHour: null,
  saturdayEndHour: null,
  sundayStartHour: null,
  sundayEndHour: null,
};
