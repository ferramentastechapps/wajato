import type { ProtectionAlertType } from '@/lib/whatsapp/instances-protection';
import type { LatestChipDisconnection } from '@/lib/repositories/disconnection-analysis-repository';

export type { LatestChipDisconnection };

export interface Alert {
  type?: ProtectionAlertType;
  message: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  pausedAt?: string | null;
  triggeredAt?: string | null;
}

export type WarmupStage = 'FOUNDATION' | 'EXPANSION' | 'MATURED';

export interface Instance {
  id: string;
  name: string;
  status: 'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED';
  phone: string | null;
  qrCode: string | null;
  profileName: string | null;
  profilePicUrl: string | null;
  warmupProgress: number;
  heatScore: number;
  activeWarmupType: 'SINGLE' | 'POOL' | 'MATURED' | 'WARMED' | 'NONE';
  warmupStage?: WarmupStage | string;
  warmupCampaignId: string | null;
  warmupPoolId: string | null;
  proxy: string | null;
  dailyMsgCount: number;
  campaignDailyMsgCount?: number;
  warmupDailyMsgCount?: number;
  hourlyMsgCount: number;
  maxDailyLimit?: number;
  dailyLimitToday?: number;
  campaignDailyLimit?: number;
  warmupDailyLimit?: number;
  inheritPreviousDayLimits?: boolean;
  healthScore: number;
  lastMessageAt: string | null;
  isInCooldown: boolean;
  protectionScore: number;
  alerts: Alert[];
  unrepliedMsgCount: number;
  maxUnrepliedLimit: number;
  unrepliedBlockEnabled: boolean;
  allowCampaigns: boolean;
  isOfficial?: boolean;
  isMatured?: boolean;
  autoWarmup?: boolean;
  companyId: string | null;
  latestDisconnection?: LatestChipDisconnection | null;
}

export interface CompanyOption {
  id: string;
  name: string;
}

export interface ProxyOption {
  id: string;
  url: string;
  name: string | null;
  inUse: boolean;
}

export const MAX_DAILY = 200;
export const MAX_HOURLY = 60;

export const PROTECTION_GUIDE = [
  {
    icon: '🌐',
    title: 'Configure um Proxy para cada chip',
    desc: 'Cada número precisa de um IP dedicado. Sem proxy, todos os chips compartilham o mesmo IP do servidor, facilitando o ban em cascata pela Meta.',
  },
  {
    icon: '🔥',
    title: 'Aqueça antes de disparar',
    desc: 'Nunca use um chip novo/frio para campanhas. Inicie um ciclo de aquecimento de 7-30 dias com conversas naturais antes de fazer envios em massa.',
  },
  {
    icon: '📊',
    title: 'Respeite os limites',
    desc: 'Máximo 200 mensagens/dia e 60 mensagens/hora por chip. O sistema bloqueia automaticamente ao atingir esses limites.',
  },
  {
    icon: '⏸️',
    title: 'Não force chips com saúde baixa',
    desc: 'Se a saúde cair abaixo de 40%, pause todos os envios por 24h. O chip precisa de descanso para recuperar.',
  },
  {
    icon: '💬',
    title: 'Interaja naturalmente',
    desc: 'Responda mensagens recebidas, não só envie. O WhatsApp penaliza contas que só disparam sem receber respostas.',
  },
  {
    icon: '🔄',
    title: 'Use múltiplos chips em rodízio',
    desc: 'O Chip Router distribui envios automaticamente entre chips saudáveis. Quanto mais chips, menor a carga individual.',
  },
];
