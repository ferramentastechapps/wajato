export interface WarmupProgressAccumulator {
  warmupProgress: number;
  heatScore: number;
  activeWarmupType: 'SINGLE' | 'POOL' | 'MATURED' | 'NONE';
  warmupCampaignId: string | null;
  warmupPoolId: string | null;
  isMatured: boolean;
}

export interface WarmupItemRow {
  id: string;
  currentDay: number;
  totalDays: number;
  heatScore: number;
  status: string;
  continuousMode?: boolean;
}

function inspectWarmupGroup(
  items: WarmupItemRow[],
  state: {
    bestProgress: number;
    bestHeat: number;
    hasCompletedOrContinuous: boolean;
  },
  assignId: (id: string) => void
): void {
  for (const item of items) {
    const prog = Math.min(
      100,
      Math.round(
        (Math.min(item.currentDay, item.totalDays) / item.totalDays) * 100
      )
    );
    if (prog > state.bestProgress) state.bestProgress = prog;
    if (item.heatScore > state.bestHeat) state.bestHeat = item.heatScore;
    if (
      item.status === 'COMPLETED' ||
      item.currentDay >= item.totalDays ||
      (item.continuousMode && item.currentDay >= item.totalDays)
    ) {
      state.hasCompletedOrContinuous = true;
    }
    assignId(item.id);
  }
}

export function computeWarmupProgress(
  userCampaigns: WarmupItemRow[],
  userPools: WarmupItemRow[]
): WarmupProgressAccumulator {
  const result: WarmupProgressAccumulator = {
    warmupProgress: 0,
    heatScore: 0,
    activeWarmupType: 'NONE',
    warmupCampaignId: null,
    warmupPoolId: null,
    isMatured: false,
  };

  if (userCampaigns.length === 0 && userPools.length === 0) return result;

  const stats = {
    bestProgress: 0,
    bestHeat: 0,
    hasCompletedOrContinuous: false,
  };

  inspectWarmupGroup(userCampaigns, stats, (id) => {
    if (!result.warmupCampaignId) result.warmupCampaignId = id;
  });
  inspectWarmupGroup(userPools, stats, (id) => {
    if (!result.warmupPoolId) result.warmupPoolId = id;
  });

  result.warmupProgress = stats.bestProgress;
  result.heatScore = stats.bestHeat || (stats.bestProgress >= 100 ? 100 : 0);

  if (stats.hasCompletedOrContinuous || stats.bestProgress >= 100) {
    result.isMatured = true;
    result.activeWarmupType = 'MATURED';
    result.warmupProgress = 100;
  } else if (
    userCampaigns.some((c) => c.status === 'RUNNING' || c.status === 'PAUSED')
  ) {
    result.activeWarmupType = 'SINGLE';
  } else if (
    userPools.some((p) => p.status === 'RUNNING' || p.status === 'PAUSED')
  ) {
    result.activeWarmupType = 'POOL';
  }

  return result;
}

export interface ProtectionAlert {
  message: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
}

interface ProtectionMetricsInput {
  hasProxy: boolean;
  healthScore: number;
  isWarmedOrWarming: boolean;
  isBlockedByUnreplied: boolean;
  unrepliedMsgCount: number;
  dailyMsgCount: number;
  hourlyMsgCount: number;
  warmup: WarmupProgressAccumulator;
}

function collectConnectedAlerts(m: ProtectionMetricsInput): ProtectionAlert[] {
  const alerts: ProtectionAlert[] = [];
  if (m.isBlockedByUnreplied) {
    alerts.push({
      message: `Pausado por segurança: enviou ${m.unrepliedMsgCount} mensagens consecutivas sem nenhuma resposta de clientes.`,
      severity: 'HIGH',
    });
  }
  if (!m.hasProxy) {
    alerts.push({
      message: 'Sem proxy — risco de ban por IP compartilhado',
      severity: 'HIGH',
    });
  }
  if (m.healthScore < 40) {
    alerts.push({
      message: `Saúde crítica (${m.healthScore}%) — pause envios por 24h`,
      severity: 'HIGH',
    });
  } else if (m.healthScore < 70) {
    alerts.push({
      message: `Saúde degradada (${m.healthScore}%) — monitore de perto`,
      severity: 'LOW',
    });
  }
  if (m.dailyMsgCount > 160) {
    alerts.push({
      message: `${m.dailyMsgCount}/200 msgs hoje — perto do limite diário`,
      severity: 'MEDIUM',
    });
  }
  if (m.hourlyMsgCount > 48) {
    alerts.push({
      message: `${m.hourlyMsgCount}/60 msgs/h — perto do limite horário`,
      severity: 'MEDIUM',
    });
  }
  if (m.warmup.activeWarmupType === 'NONE' && m.warmup.heatScore < 50) {
    alerts.push({
      message: 'Chip frio — aqueça antes de usar para campanhas',
      severity: 'LOW',
    });
  }
  return alerts;
}

export function buildProtectionSummary(params: {
  proxy: string | null;
  healthScore: number;
  unrepliedBlockEnabled: boolean;
  unrepliedMsgCount: number;
  maxUnrepliedLimit: number;
  status: string;
  dailyMsgCount: number;
  hourlyMsgCount: number;
  warmup: WarmupProgressAccumulator;
}): { protectionScore: number; alerts: ProtectionAlert[] } {
  const hasProxy = Boolean(params.proxy);
  const healthScore = params.healthScore;
  const isWarmedOrWarming =
    params.warmup.activeWarmupType !== 'NONE' || params.warmup.heatScore >= 70;
  const isBlockedByUnreplied =
    params.unrepliedBlockEnabled &&
    params.unrepliedMsgCount >= params.maxUnrepliedLimit;

  let protectionScore =
    (hasProxy ? 30 : 0) +
    (healthScore >= 70 ? 30 : healthScore >= 40 ? 15 : 0) +
    (isWarmedOrWarming ? 20 : 0) +
    (params.dailyMsgCount < 160 ? 20 : params.dailyMsgCount < 200 ? 10 : 0);

  if (isBlockedByUnreplied) protectionScore = 0;

  const alerts =
    params.status === 'CONNECTED'
      ? collectConnectedAlerts({
          hasProxy,
          healthScore,
          isWarmedOrWarming,
          isBlockedByUnreplied,
          unrepliedMsgCount: params.unrepliedMsgCount,
          dailyMsgCount: params.dailyMsgCount,
          hourlyMsgCount: params.hourlyMsgCount,
          warmup: params.warmup,
        })
      : [];

  return { protectionScore, alerts };
}
