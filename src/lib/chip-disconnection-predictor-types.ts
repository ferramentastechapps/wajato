export type PreDisconnectionRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface DisconnectionSampleRow {
  instanceName: string;
  disconnectedAt: Date;
  messagesSentToday: number;
  healthScore: number;
  averageSendIntervalSeconds: number | null;
}

export interface ChipDisconnectionPattern {
  totalDrops: number;
  recentDrops24h: number;
  recentDrops7d: number;
  typicalDropVolume: number | null;
  volumeSampleSource: 'CHIP' | 'GLOBAL' | 'NONE';
  peakDropHoursBRT: number[];
  typicalDropHealth: number | null;
}

export interface ChipLiveRiskInput {
  name: string;
  profileName: string | null;
  status: string;
  companyId: string | null;
  isOfficial: boolean;
  healthScore: number;
  dailyMsgCount: number;
  dailyLimitToday: number;
  hourlyMsgCount: number;
  unrepliedMsgCount: number;
  maxUnrepliedLimit: number;
  unrepliedBlockEnabled: boolean;
  proxy: string | null;
  allowCampaigns: boolean;
  warmupStage: string;
}

export interface ChipPreDisconnectionAssessment {
  instanceName: string;
  profileName: string | null;
  companyId: string | null;
  riskScore: number;
  riskLevel: PreDisconnectionRiskLevel;
  reasons: string[];
  recommendedAction: string;
  metrics: {
    healthScore: number;
    dailyMsgCount: number;
    dailyLimitToday: number;
    hourlyMsgCount: number;
    unrepliedMsgCount: number;
    maxUnrepliedLimit: number;
    recentFailures30m: number;
    recentFailures2h: number;
    recentDrops24h: number;
    typicalDropVolume: number | null;
  };
}
