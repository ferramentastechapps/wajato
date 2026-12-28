import type { ChipHealthEvent } from './chip-protection-telemetry';
import type {
  ChipDisconnectionPattern,
  ChipLiveRiskInput,
  ChipPreDisconnectionAssessment,
  DisconnectionSampleRow,
  PreDisconnectionRiskLevel,
} from './chip-disconnection-predictor-types';

export type {
  ChipDisconnectionPattern,
  ChipLiveRiskInput,
  ChipPreDisconnectionAssessment,
  DisconnectionSampleRow,
  PreDisconnectionRiskLevel,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const THIRTY_MIN_MS = 30 * 60 * 1000;
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const MAX_HOURLY_LIMIT = 60;

const FAILURE_HINT_RULES: Array<{ terms: string[]; label: string }> = [
  { terms: ['device jid', 'client is nil'], label: 'sessão/JID instável' },
  {
    terms: ['connection closed', 'econnreset', 'socket hang up'],
    label: 'queda de socket',
  },
  { terms: ['428', 'stream errored'], label: 'erro de stream WhatsApp' },
  {
    terms: ['not authorized', '401', 'logout'],
    label: 'alerta de autenticação',
  },
  { terms: ['timeout'], label: 'timeout de rede/proxy' },
];

export function getBrtHour(date: Date): number {
  return (date.getUTCHours() - 3 + 24) % 24;
}

function computePercentile(values: number[], ratio: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((sorted.length - 1) * ratio))
  );
  return sorted[idx];
}

function extractPeakHours(
  rows: DisconnectionSampleRow[],
  minCount: number
): number[] {
  const counts = new Map<number, number>();
  for (const row of rows) {
    const h = getBrtHour(row.disconnectedAt);
    counts.set(h, (counts.get(h) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .filter(([, count]) => count >= minCount)
    .map(([hour]) => hour)
    .sort((a, b) => a - b);
}

/**
 * Extrai padrões históricos de desconexão para um chip (com fallback global quando há poucas quedas).
 */
export function buildChipDisconnectionPattern(
  instanceName: string,
  allDedupedRows: DisconnectionSampleRow[],
  now: Date = new Date()
): ChipDisconnectionPattern {
  const chipRows = allDedupedRows.filter(
    (r) => r.instanceName === instanceName
  );
  const nowMs = now.getTime();
  const recentDrops24h = chipRows.filter(
    (r) => nowMs - r.disconnectedAt.getTime() <= DAY_MS
  ).length;
  const recentDrops7d = chipRows.filter(
    (r) => nowMs - r.disconnectedAt.getTime() <= 7 * DAY_MS
  ).length;

  const chipVolumes = chipRows
    .map((r) => r.messagesSentToday)
    .filter((v) => v >= 25);
  const globalVolumes = allDedupedRows
    .map((r) => r.messagesSentToday)
    .filter((v) => v >= 25);

  let typicalDropVolume: number | null = null;
  let volumeSampleSource: 'CHIP' | 'GLOBAL' | 'NONE' = 'NONE';
  if (chipVolumes.length >= 2) {
    typicalDropVolume = computePercentile(chipVolumes, 0.35);
    volumeSampleSource = 'CHIP';
  } else if (globalVolumes.length >= 3) {
    typicalDropVolume = computePercentile(globalVolumes, 0.5);
    volumeSampleSource = 'GLOBAL';
  }

  const chipPeakHours = extractPeakHours(chipRows, 2);
  const peakDropHoursBRT =
    chipPeakHours.length > 0
      ? chipPeakHours
      : extractPeakHours(allDedupedRows, 3);

  const degradedHealths = chipRows
    .map((r) => r.healthScore)
    .filter((h) => h > 0 && h < 100);
  const typicalDropHealth =
    degradedHealths.length > 0 ? computePercentile(degradedHealths, 0.5) : null;

  return {
    totalDrops: chipRows.length,
    recentDrops24h,
    recentDrops7d,
    typicalDropVolume,
    volumeSampleSource,
    peakDropHoursBRT,
    typicalDropHealth,
  };
}

function summarizeRecentFailureHints(events: ChipHealthEvent[]): string {
  const joined = events.map((e) => e.reason.toLowerCase()).join(' | ');
  const hints = FAILURE_HINT_RULES.filter((rule) =>
    rule.terms.some((term) => joined.includes(term))
  ).map((rule) => rule.label);
  return hints.length > 0 ? ` (${hints.join(', ')})` : '';
}

function addSignal(
  state: { score: number; reasons: string[] },
  points: number,
  reason: string
): void {
  state.score += points;
  state.reasons.push(reason);
}

function evaluateFailureBurstAndHealth(
  chip: ChipLiveRiskInput,
  healthEvents: ChipHealthEvent[],
  nowMs: number,
  state: { score: number; reasons: string[] }
): { recentFailures30m: number; recentFailures2h: number } {
  const failureEvents = healthEvents.filter((e) => e.type === 'FAILURE');
  const failures30m = failureEvents.filter((e) => {
    const t = Date.parse(e.timestamp);
    return Number.isFinite(t) && nowMs - t <= THIRTY_MIN_MS;
  });
  const failures2h = failureEvents.filter((e) => {
    const t = Date.parse(e.timestamp);
    return Number.isFinite(t) && nowMs - t <= TWO_HOURS_MS;
  });

  if (failures30m.length >= 3) {
    addSignal(
      state,
      45,
      `${failures30m.length} falhas de envio nos últimos 30 min${summarizeRecentFailureHints(failures30m)}`
    );
  } else if (failures30m.length >= 2) {
    addSignal(
      state,
      35,
      `${failures30m.length} falhas de envio nos últimos 30 min${summarizeRecentFailureHints(failures30m)}`
    );
  } else if (failures2h.length >= 3) {
    addSignal(
      state,
      25,
      `${failures2h.length} falhas de envio nas últimas 2h${summarizeRecentFailureHints(failures2h)}`
    );
  }

  const penalty2h = failures2h.reduce(
    (sum, e) => sum + (e.delta < 0 ? Math.abs(e.delta) : 0),
    0
  );

  if (chip.healthScore < 45) {
    addSignal(state, 45, `Saúde crítica em ${chip.healthScore}%`);
  } else if (chip.healthScore < 65) {
    addSignal(state, 30, `Saúde degradada em ${chip.healthScore}%`);
  } else if (chip.healthScore < 75) {
    addSignal(state, 18, `Saúde em queda (${chip.healthScore}%)`);
  }

  if (penalty2h >= 10) {
    addSignal(
      state,
      15,
      `Perda rápida de ${penalty2h} pts de saúde nas últimas 2h`
    );
  }

  return {
    recentFailures30m: failures30m.length,
    recentFailures2h: failures2h.length,
  };
}

function evaluateDropFrequencySignals(
  chip: ChipLiveRiskInput,
  pattern: ChipDisconnectionPattern,
  recentFailures2h: number,
  state: { score: number; reasons: string[] }
): void {
  if (pattern.recentDrops24h >= 2) {
    addSignal(
      state,
      30,
      `Chip já desconectou ${pattern.recentDrops24h}x nas últimas 24h`
    );
    return;
  }
  if (
    pattern.recentDrops24h === 1 &&
    (recentFailures2h > 0 || chip.dailyMsgCount > 0)
  ) {
    addSignal(state, 12, 'Chip já teve 1 desconexão nas últimas 24h');
    return;
  }
  if (pattern.recentDrops7d >= 3) {
    addSignal(
      state,
      15,
      `Histórico instável: ${pattern.recentDrops7d} quedas nos últimos 7 dias`
    );
  }
}

function evaluateHistoricalVolumeAndHour(
  chip: ChipLiveRiskInput,
  pattern: ChipDisconnectionPattern,
  recentFailures2h: number,
  now: Date,
  state: { score: number; reasons: string[] }
): void {
  if (pattern.typicalDropVolume !== null && chip.dailyMsgCount > 0) {
    const ratio = chip.dailyMsgCount / pattern.typicalDropVolume;
    const isChipSpecific = pattern.volumeSampleSource === 'CHIP';
    const scope = isChipSpecific
      ? 'do padrão de queda deste chip'
      : 'do padrão médio de queda dos chips';
    if (ratio >= 0.95) {
      addSignal(
        state,
        isChipSpecific ? 28 : 18,
        `Volume hoje (${chip.dailyMsgCount} msgs) atingiu ${Math.round(ratio * 100)}% ${scope} (~${pattern.typicalDropVolume} msgs)`
      );
    } else if (ratio >= 0.8) {
      addSignal(
        state,
        isChipSpecific ? 18 : 12,
        `Volume hoje (${chip.dailyMsgCount} msgs) chegou a ${Math.round(ratio * 100)}% ${scope} (~${pattern.typicalDropVolume} msgs)`
      );
    }
  }

  const currentHourBRT = getBrtHour(now);
  const inPeakWindow = pattern.peakDropHoursBRT.some(
    (h) =>
      Math.abs(h - currentHourBRT) <= 1 || Math.abs(h - currentHourBRT) === 23
  );
  if (inPeakWindow && (chip.dailyMsgCount >= 5 || recentFailures2h > 0)) {
    addSignal(
      state,
      12,
      `Horário atual (${String(currentHourBRT).padStart(2, '0')}h BRT) coincide com janela recorrente de quedas`
    );
  }
}

function evaluateLoadAndProtectionSignals(
  chip: ChipLiveRiskInput,
  state: { score: number; reasons: string[] }
): void {
  if (chip.maxUnrepliedLimit > 0 && chip.unrepliedMsgCount > 0) {
    const ratio = chip.unrepliedMsgCount / chip.maxUnrepliedLimit;
    if (ratio >= 1 && !chip.unrepliedBlockEnabled) {
      addSignal(
        state,
        22,
        `${chip.unrepliedMsgCount}/${chip.maxUnrepliedLimit} envios sem resposta com proteção automática desligada`
      );
    } else if (ratio >= 0.8) {
      addSignal(
        state,
        15,
        `Pressão alta de envios sem resposta (${chip.unrepliedMsgCount}/${chip.maxUnrepliedLimit})`
      );
    }
  }

  if (chip.hourlyMsgCount >= Math.floor(MAX_HOURLY_LIMIT * 0.75)) {
    addSignal(
      state,
      20,
      `Velocidade horária alta (${chip.hourlyMsgCount}/${MAX_HOURLY_LIMIT} msgs nos últimos 60 min)`
    );
  }

  const dailyCap = chip.dailyLimitToday > 0 ? chip.dailyLimitToday : 200;
  if (chip.dailyMsgCount >= Math.floor(dailyCap * 0.85)) {
    addSignal(
      state,
      15,
      `Próximo do limite diário (${chip.dailyMsgCount}/${dailyCap} msgs hoje)`
    );
  }

  if (!chip.proxy && chip.dailyMsgCount > 0) {
    addSignal(state, 15, 'Chip ativo sem proxy dedicado configurado');
  }
}

function resolveRiskLevel(score: number): PreDisconnectionRiskLevel {
  if (score >= 75) return 'CRITICAL';
  if (score >= 55) return 'HIGH';
  if (score >= 30) return 'MEDIUM';
  return 'LOW';
}

function buildRecommendedAction(
  chip: ChipLiveRiskInput,
  riskLevel: PreDisconnectionRiskLevel,
  recentFailures30m: number
): string {
  if (riskLevel === 'CRITICAL') {
    return !chip.proxy
      ? 'Pausar envios imediatamente, configurar proxy dedicado e aguardar 1-2h antes de retomar.'
      : 'Pausar disparos/aquecimento deste chip por 1-2h e verificar o proxy antes que desconecte.';
  }
  if (riskLevel === 'HIGH') {
    return recentFailures30m >= 2
      ? 'Reduzir ritmo ou pausar temporariamente e checar proxy/sessão do chip.'
      : 'Reduzir o volume restante hoje e aumentar os intervalos entre mensagens.';
  }
  if (riskLevel === 'MEDIUM') {
    return 'Monitorar ritmo de envio, proxy e respostas nas próximas horas.';
  }
  return 'Operação dentro dos padrões normais.';
}

/**
 * Avalia o risco preditivo de desconexão de um chip conectado antes da queda ocorrer.
 */
export function evaluateChipPreDisconnectionRisk(
  chip: ChipLiveRiskInput,
  pattern: ChipDisconnectionPattern,
  healthEvents: ChipHealthEvent[],
  now: Date = new Date()
): ChipPreDisconnectionAssessment {
  const state = { score: 0, reasons: [] as string[] };
  const { recentFailures30m, recentFailures2h } = evaluateFailureBurstAndHealth(
    chip,
    healthEvents,
    now.getTime(),
    state
  );
  evaluateDropFrequencySignals(chip, pattern, recentFailures2h, state);
  evaluateHistoricalVolumeAndHour(chip, pattern, recentFailures2h, now, state);
  evaluateLoadAndProtectionSignals(chip, state);

  const riskScore = Math.min(100, state.score);
  const riskLevel = resolveRiskLevel(riskScore);

  return {
    instanceName: chip.name,
    profileName: chip.profileName,
    companyId: chip.companyId,
    riskScore,
    riskLevel,
    reasons: state.reasons,
    recommendedAction: buildRecommendedAction(
      chip,
      riskLevel,
      recentFailures30m
    ),
    metrics: {
      healthScore: chip.healthScore,
      dailyMsgCount: chip.dailyMsgCount,
      dailyLimitToday: chip.dailyLimitToday,
      hourlyMsgCount: chip.hourlyMsgCount,
      unrepliedMsgCount: chip.unrepliedMsgCount,
      maxUnrepliedLimit: chip.maxUnrepliedLimit,
      recentFailures30m,
      recentFailures2h,
      recentDrops24h: pattern.recentDrops24h,
      typicalDropVolume: pattern.typicalDropVolume,
    },
  };
}
