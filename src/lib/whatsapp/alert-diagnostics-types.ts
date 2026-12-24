import type { ChipHealthEvent } from '@/lib/chip-protection-telemetry';
import type { WarmupItemRow } from './instances-protection';

export type PauseTimestampSource =
  'EXACT' | 'ESTIMATED_LAST_SEND' | 'ESTIMATED_UPDATED_AT';

export interface OutboundSendSample {
  timestamp: string;
  channel: 'Campanha' | 'Aquecimento' | 'Pool';
  target: string;
  status: string;
  replied: boolean;
}

export interface HistoricalFailureSample {
  id: string;
  timestamp: string;
  source: 'Campanha' | 'Aquecimento' | 'Pool';
  reason: string;
  target?: string;
  campaignName?: string;
}

export interface InstanceAlertDiagnostics {
  instance: {
    name: string;
    profileName: string | null;
    phone: string | null;
    status: string;
    healthScore: number;
    proxy: string | null;
    dailyMsgCount: number;
    dailyLimitToday: number;
    campaignDailyMsgCount?: number;
    campaignDailyLimit?: number;
    warmupDailyMsgCount?: number;
    warmupDailyLimit?: number;
    hourlyMsgCount: number;
    unrepliedMsgCount: number;
    maxUnrepliedLimit: number;
    unrepliedBlockEnabled: boolean;
    updatedAt: string;
  };
  pauseDetails: {
    isPaused: boolean;
    pausedAt: string | null;
    pausedAtSource: PauseTimestampSource | null;
    lastInboundAt: string | null;
    recentOutbound: OutboundSendSample[];
  };
  dailyLimitDetails?: {
    isPaused: boolean;
    pausedAt: string | null;
    pausedAtSource: PauseTimestampSource | null;
    campaignReached: boolean;
    totalReached: boolean;
  };
  healthDetails: {
    healthScore: number;
    pointsLost: number;
    statusLabel: 'Saudável' | 'Degradada' | 'Crítica';
    summaryReason: string;
    events: ChipHealthEvent[];
    historicalFailures: HistoricalFailureSample[];
  };
  warmupDetails: {
    warmupStage: string;
    warmupProgress: number;
    heatScore: number;
    activeWarmupType: string;
    distinctContacts: number;
  };
}

export interface BuildDiagnosticsInput {
  instance: {
    name: string;
    profileName: string | null;
    phone: string | null;
    status: string;
    healthScore: number;
    proxy: string | null;
    dailyMsgCount: number;
    dailyLimitToday: number;
    campaignDailyMsgCount?: number;
    campaignDailyLimit?: number;
    warmupDailyMsgCount?: number;
    warmupDailyLimit?: number;
    hourlyMsgCount: number;
    unrepliedMsgCount: number;
    maxUnrepliedLimit: number;
    unrepliedBlockEnabled: boolean;
    warmupStage: string;
    updatedAt: Date;
  };
  unrepliedPausedAt: string | null;
  dailyLimitPausedAt?: string | null;
  healthEvents: ChipHealthEvent[];
  failedMessageLogs: Array<{
    id: string;
    error: string | null;
    sentAt: Date | null;
    hookSentAt: Date | null;
    updatedAt: Date;
    contact?: { phone: string; name: string | null } | null;
    campaign?: { name: string } | null;
  }>;
  outboundMessageLogs: Array<{
    instanceName: string | null;
    hookInstanceName: string | null;
    sentAt: Date | null;
    hookSentAt: Date | null;
    repliedAt: Date | null;
    hookRepliedAt: Date | null;
    updatedAt: Date;
    status: string;
    contact?: { phone: string; name: string | null } | null;
  }>;
  warmupLogs: Array<{
    id: string;
    toPhone: string;
    status: string;
    createdAt: Date;
  }>;
  warmupPoolLogs: Array<{
    id: string;
    toInstance: string;
    status: string;
    createdAt: Date;
  }>;
  lastInboundChatAt: Date | null;
  warmupCampaigns: WarmupItemRow[];
  warmupPools: WarmupItemRow[];
}
