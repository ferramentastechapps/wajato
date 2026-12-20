export interface WarmupCampaign {
  id: string;
  name?: string;
  sourceInstance: string;
  targetInstance?: string;
  targetPhone: string;
  targetPhones?: string | null;
  isGroup?: boolean;
  status: 'RUNNING' | 'PAUSED' | 'STOPPED' | 'COMPLETED';
  continuousMode?: boolean;
  isPrimaryContact?: boolean;
  stage?: string;
  currentDay: number;
  totalDays: number;
  msgsSentToday: number;
  targetMsgsToday: number;
  heatScore: number;
  startHour: number;
  endHour: number;
  lastMessageAt?: string;
  createdAt: string;
  stats?: {
    total: number;
    successful: number;
    successRate: number;
    msgsToday: number;
    consecutiveFailures?: number;
    lastMessage?: { text: string; at: string; type: string };
    messageTypeBreakdown: Record<string, number>;
  };
}

export interface WarmupPool {
  id: string;
  name: string;
  instanceNames: string[];
  status: 'RUNNING' | 'PAUSED' | 'STOPPED' | 'COMPLETED';
  continuousMode?: boolean;
  currentDay: number;
  totalDays: number;
  msgsSentToday: number;
  targetMsgsToday: number;
  heatScore: number;
  startHour: number;
  endHour: number;
  lastMessageAt?: string;
  createdAt: string;
  stats?: {
    total: number;
    successful: number;
    successRate: number;
    msgsToday: number;
    lastMessage?: {
      text: string;
      from: string;
      to: string;
      at: string;
      type: string;
    };
    messageTypeBreakdown: Record<string, number>;
  };
}

export interface WhatsAppInst {
  name: string;
  status: string;
  phone: string | null;
  dailyMsgCount?: number;
  maxDailyLimit?: number;
  dailyLimitToday?: number;
  warmupStage?: string;
}

export const STATUS_CONFIG = {
  RUNNING: {
    label: 'Ativo',
    color: '#10b981',
    bg: 'rgba(16,185,129,0.15)',
    dot: '#10b981',
  },
  PAUSED: {
    label: 'Pausado',
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.15)',
    dot: '#f59e0b',
  },
  STOPPED: {
    label: 'Encerrado',
    color: '#6b7280',
    bg: 'rgba(107,114,128,0.15)',
    dot: '#6b7280',
  },
  COMPLETED: {
    label: 'Concluído',
    color: '#3b82f6',
    bg: 'rgba(59,130,246,0.15)',
    dot: '#3b82f6',
  },
};

export const TYPE_ICONS: Record<string, string> = {
  TEXT: '💬',
  EMOJI: '😊',
  REACTION: '👍',
  STICKER: '🎭',
  AUDIO: '🎤',
};
