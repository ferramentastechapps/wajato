import type { ChipHealthEvent } from '@/lib/chip-protection-telemetry';
import type {
  BuildDiagnosticsInput,
  HistoricalFailureSample,
  InstanceAlertDiagnostics,
  OutboundSendSample,
  PauseTimestampSource,
} from './alert-diagnostics-types';
import { computeWarmupProgress } from './instances-protection';

export type {
  BuildDiagnosticsInput,
  HistoricalFailureSample,
  InstanceAlertDiagnostics,
  OutboundSendSample,
  PauseTimestampSource,
};

function classifyErrorReason(reason: string): 'LOGOUT' | 'TRANSIENT' | 'OTHER' {
  const lower = reason.toLowerCase();
  const logoutTerms = [
    'logout',
    'logged out',
    'session expired',
    'unauthorized',
    '401',
  ];
  if (logoutTerms.some((t) => lower.includes(t))) return 'LOGOUT';

  const transientTerms = [
    'connection closed',
    'socket hang up',
    'econnreset',
    '428',
    'stream errored',
  ];
  if (transientTerms.some((t) => lower.includes(t))) return 'TRANSIENT';
  return 'OTHER';
}

function summarizeErrorCategories(reasons: string[]): string[] {
  let logoutCount = 0;
  let transientCount = 0;
  let otherCount = 0;
  for (const r of reasons) {
    const kind = classifyErrorReason(r);
    if (kind === 'LOGOUT') logoutCount++;
    else if (kind === 'TRANSIENT') transientCount++;
    else otherCount++;
  }
  const parts: string[] = [];
  if (logoutCount > 0) parts.push(`${logoutCount} desconexão/sessão (-20 pts)`);
  if (otherCount > 0) parts.push(`${otherCount} erro(s) de envio (-3 pts)`);
  if (transientCount > 0)
    parts.push(`${transientCount} instabilidade(s) de conexão (-1 pt)`);
  return parts;
}

function buildHealthSummaryReason(
  healthScore: number,
  events: ChipHealthEvent[],
  historicalFailures: HistoricalFailureSample[]
): string {
  if (healthScore >= 100 && events.length === 0) {
    return 'A saúde deste chip está em 100%, sem penalidades recentes.';
  }

  const failureEvents = events.filter(
    (e) => e.type === 'FAILURE' || e.type === 'DISCONNECTED'
  );
  const reasonsToAnalyze =
    failureEvents.length > 0
      ? failureEvents.map((e) => e.reason)
      : historicalFailures.map((f) => f.reason);

  if (reasonsToAnalyze.length === 0) {
    return healthScore < 100
      ? `A saúde caiu para ${healthScore}% (-${100 - healthScore} pts) devido a falhas ou quedas de conexão anteriores ao rastreamento detalhado de eventos. Novos erros passarão a ser listados abaixo com horário e motivo exato; cada envio com sucesso recupera +1%.`
      : 'Nenhuma falha recente registrada.';
  }

  const parts = summarizeErrorCategories(reasonsToAnalyze);
  const sourceLabel =
    failureEvents.length > 0
      ? 'eventos recentes registrados'
      : 'falhas recentes no histórico de envios';

  return `Saúde em ${healthScore}% após ${reasonsToAnalyze.length} ${sourceLabel}: ${parts.join(', ')}. Cada envio bem-sucedido recupera +1% (até 100%).`;
}

function buildRecentOutboundList(
  input: BuildDiagnosticsInput
): OutboundSendSample[] {
  const instanceName = input.instance.name;
  const items: OutboundSendSample[] = [];

  for (const log of input.outboundMessageLogs) {
    const isHook =
      log.hookInstanceName === instanceName &&
      log.instanceName !== instanceName;
    const ts = isHook ? log.hookSentAt : log.sentAt;
    if (!ts) continue;
    items.push({
      timestamp: ts.toISOString(),
      channel: 'Campanha',
      target: log.contact?.name || log.contact?.phone || 'Contato',
      status: log.status,
      replied: Boolean(isHook ? log.hookRepliedAt : log.repliedAt),
    });
  }

  for (const w of input.warmupLogs) {
    items.push({
      timestamp: w.createdAt.toISOString(),
      channel: 'Aquecimento',
      target: w.toPhone,
      status: w.status,
      replied: false,
    });
  }

  for (const p of input.warmupPoolLogs) {
    items.push({
      timestamp: p.createdAt.toISOString(),
      channel: 'Pool',
      target: p.toInstance,
      status: p.status,
      replied: false,
    });
  }

  return items
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    .slice(0, 8);
}

function resolveLastInboundTimestamp(
  input: BuildDiagnosticsInput
): string | null {
  const candidates: number[] = [];
  if (input.lastInboundChatAt) {
    candidates.push(input.lastInboundChatAt.getTime());
  }
  for (const log of input.outboundMessageLogs) {
    if (log.repliedAt) candidates.push(log.repliedAt.getTime());
    if (log.hookRepliedAt) candidates.push(log.hookRepliedAt.getTime());
  }
  if (candidates.length === 0) return null;
  return new Date(Math.max(...candidates)).toISOString();
}

function buildHistoricalFailures(
  input: BuildDiagnosticsInput
): HistoricalFailureSample[] {
  const campaignFailures: HistoricalFailureSample[] =
    input.failedMessageLogs.map((log) => ({
      id: `msg-${log.id}`,
      timestamp: (log.sentAt || log.hookSentAt || log.updatedAt).toISOString(),
      source: 'Campanha',
      reason: log.error || 'Falha no envio da campanha',
      target: log.contact?.name || log.contact?.phone,
      campaignName: log.campaign?.name,
    }));

  const warmupFailures: HistoricalFailureSample[] = input.warmupLogs
    .filter((w) => w.status === 'FAILED')
    .map((w) => ({
      id: `warmup-${w.id}`,
      timestamp: w.createdAt.toISOString(),
      source: 'Aquecimento',
      reason: 'Falha ao enviar mensagem de aquecimento',
      target: w.toPhone,
    }));

  const poolFailures: HistoricalFailureSample[] = input.warmupPoolLogs
    .filter((p) => p.status === 'FAILED')
    .map((p) => ({
      id: `pool-${p.id}`,
      timestamp: p.createdAt.toISOString(),
      source: 'Pool',
      reason: `Falha ao enviar no pool para ${p.toInstance}`,
      target: p.toInstance,
    }));

  return [...campaignFailures, ...warmupFailures, ...poolFailures]
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    .slice(0, 15);
}

function resolvePauseTiming(
  isPaused: boolean,
  unrepliedPausedAt: string | null,
  recentOutbound: OutboundSendSample[],
  updatedAt: Date
): { pausedAt: string | null; pausedAtSource: PauseTimestampSource | null } {
  if (!isPaused) return { pausedAt: null, pausedAtSource: null };
  if (unrepliedPausedAt) {
    return { pausedAt: unrepliedPausedAt, pausedAtSource: 'EXACT' };
  }
  if (recentOutbound.length > 0) {
    return {
      pausedAt: recentOutbound[0].timestamp,
      pausedAtSource: 'ESTIMATED_LAST_SEND',
    };
  }
  return {
    pausedAt: updatedAt.toISOString(),
    pausedAtSource: 'ESTIMATED_UPDATED_AT',
  };
}

function resolveDailyLimitPauseTiming(params: {
  isDailyPaused: boolean;
  campaignReached: boolean;
  dailyLimitPausedAt: string | null | undefined;
  recentOutbound: OutboundSendSample[];
  updatedAt: Date;
}): { pausedAt: string | null; pausedAtSource: PauseTimestampSource | null } {
  if (!params.isDailyPaused) return { pausedAt: null, pausedAtSource: null };
  if (params.dailyLimitPausedAt) {
    return { pausedAt: params.dailyLimitPausedAt, pausedAtSource: 'EXACT' };
  }
  const latestCampaign = params.campaignReached
    ? params.recentOutbound.find((item) => item.channel === 'Campanha')
    : undefined;
  if (latestCampaign) {
    return {
      pausedAt: latestCampaign.timestamp,
      pausedAtSource: 'ESTIMATED_LAST_SEND',
    };
  }
  if (params.recentOutbound.length > 0) {
    return {
      pausedAt: params.recentOutbound[0].timestamp,
      pausedAtSource: 'ESTIMATED_LAST_SEND',
    };
  }
  return {
    pausedAt: params.updatedAt.toISOString(),
    pausedAtSource: 'ESTIMATED_UPDATED_AT',
  };
}

export function buildInstanceAlertDiagnostics(
  input: BuildDiagnosticsInput
): InstanceAlertDiagnostics {
  const { instance } = input;
  const isPaused =
    instance.unrepliedBlockEnabled &&
    instance.unrepliedMsgCount >= instance.maxUnrepliedLimit;

  const recentOutbound = buildRecentOutboundList(input);
  const { pausedAt, pausedAtSource } = resolvePauseTiming(
    isPaused,
    input.unrepliedPausedAt,
    recentOutbound,
    instance.updatedAt
  );
  const campaignDailyMsgCount = instance.campaignDailyMsgCount ?? 0;
  const campaignDailyLimit =
    instance.campaignDailyLimit ?? instance.dailyLimitToday ?? 200;
  const campaignReached = campaignDailyMsgCount >= campaignDailyLimit;
  const totalReached =
    instance.dailyMsgCount >= (instance.dailyLimitToday || 200);
  const isDailyPaused = campaignReached || totalReached;
  const dailyPauseTiming = resolveDailyLimitPauseTiming({
    isDailyPaused,
    campaignReached,
    dailyLimitPausedAt: input.dailyLimitPausedAt,
    recentOutbound,
    updatedAt: instance.updatedAt,
  });

  const historicalFailures = buildHistoricalFailures(input);
  const statusLabel =
    instance.healthScore >= 70
      ? 'Saudável'
      : instance.healthScore >= 40
        ? 'Degradada'
        : 'Crítica';

  const warmup = computeWarmupProgress(
    input.warmupCampaigns,
    input.warmupPools,
    {
      instanceName: instance.name,
      dbWarmupStage: instance.warmupStage,
    }
  );

  return {
    instance: {
      name: instance.name,
      profileName: instance.profileName,
      phone: instance.phone,
      status: instance.status,
      healthScore: instance.healthScore,
      proxy: instance.proxy,
      dailyMsgCount: instance.dailyMsgCount,
      dailyLimitToday: instance.dailyLimitToday,
      campaignDailyMsgCount,
      campaignDailyLimit,
      warmupDailyMsgCount: instance.warmupDailyMsgCount ?? 0,
      warmupDailyLimit: instance.warmupDailyLimit ?? 100,
      hourlyMsgCount: instance.hourlyMsgCount,
      unrepliedMsgCount: instance.unrepliedMsgCount,
      maxUnrepliedLimit: instance.maxUnrepliedLimit,
      unrepliedBlockEnabled: instance.unrepliedBlockEnabled,
      updatedAt: instance.updatedAt.toISOString(),
    },
    pauseDetails: {
      isPaused,
      pausedAt,
      pausedAtSource,
      lastInboundAt: resolveLastInboundTimestamp(input),
      recentOutbound,
    },
    dailyLimitDetails: {
      isPaused: isDailyPaused,
      pausedAt: dailyPauseTiming.pausedAt,
      pausedAtSource: dailyPauseTiming.pausedAtSource,
      campaignReached,
      totalReached,
    },
    healthDetails: {
      healthScore: instance.healthScore,
      pointsLost: Math.max(0, 100 - instance.healthScore),
      statusLabel,
      summaryReason: buildHealthSummaryReason(
        instance.healthScore,
        input.healthEvents,
        historicalFailures
      ),
      events: input.healthEvents,
      historicalFailures,
    },
    warmupDetails: {
      warmupStage: warmup.warmupStage,
      warmupProgress: warmup.warmupProgress,
      heatScore: warmup.heatScore,
      activeWarmupType: warmup.activeWarmupType,
      distinctContacts: warmup.distinctContacts,
    },
  };
}
