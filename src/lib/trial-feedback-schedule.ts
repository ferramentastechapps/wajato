/**
 * Regras de janela de horário (18h às 20h BRT) e espaçamento de fila
 * para envio de feedback pós-teste gratuito.
 */

export const TRIAL_FEEDBACK_START_HOUR = 18;
export const TRIAL_FEEDBACK_END_HOUR = 20;
export const TRIAL_FEEDBACK_MIN_DELAY_MS = 45_000;
export const TRIAL_FEEDBACK_MAX_DELAY_MS = 90_000;
export const TRIAL_FEEDBACK_INITIAL_JITTER_MAX_MS = 20_000;
export const TRIAL_FEEDBACK_MIN_POST_EXPIRY_MS = 30 * 60 * 1000;
export const TRIAL_FEEDBACK_LOOKBACK_MS = 48 * 60 * 60 * 1000;

const BRAZIL_OFFSET_MS = 3 * 60 * 60 * 1000;

function toBrazilWallClock(date: Date): Date {
  return new Date(date.getTime() - BRAZIL_OFFSET_MS);
}

/**
 * Retorna a hora atual (0..23) no fuso de Brasília (America/Sao_Paulo, UTC-3).
 */
export function getBrtHour(date: Date): number {
  return toBrazilWallClock(date).getUTCHours();
}

/**
 * Retorna a data no fuso de Brasília no formato YYYY-MM-DD.
 */
export function getBrtDateKey(date: Date): string {
  const brt = toBrazilWallClock(date);
  const year = brt.getUTCFullYear();
  const month = String(brt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(brt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Retorna o timestamp (UTC ms) mínimo em que o feedback pós-teste pode ser enviado:
 * - Se o teste encerrou antes das 18h BRT: no mesmo dia, a partir das 18h BRT (respeitando 30min pós-expiração).
 * - Se o teste encerrou a partir das 18h BRT: no dia seguinte, a partir das 18h BRT.
 */
export function getEarliestTrialFeedbackTimeMs(expiresAt: Date): number {
  const brt = toBrazilWallClock(expiresAt);
  const addDays = brt.getUTCHours() >= TRIAL_FEEDBACK_START_HOUR ? 1 : 0;
  const windowStartMs =
    Date.UTC(
      brt.getUTCFullYear(),
      brt.getUTCMonth(),
      brt.getUTCDate() + addDays,
      TRIAL_FEEDBACK_START_HOUR,
      0,
      0,
      0
    ) + BRAZIL_OFFSET_MS;

  return Math.max(
    windowStartMs,
    expiresAt.getTime() + TRIAL_FEEDBACK_MIN_POST_EXPIRY_MS
  );
}

/**
 * Retorna true quando o horário em Brasília está entre 18:00 e 19:59:59.
 */
export function isWithinTrialFeedbackWindow(date: Date): boolean {
  const hour = getBrtHour(date);
  return hour >= TRIAL_FEEDBACK_START_HOUR && hour < TRIAL_FEEDBACK_END_HOUR;
}

/**
 * Retorna o timestamp (UTC ms) do início da próxima janela 18h-20h BRT.
 * Se já estiver dentro da janela, retorna `date.getTime()`.
 */
export function getNextFeedbackWindowStartMs(date: Date): number {
  if (isWithinTrialFeedbackWindow(date)) {
    return date.getTime();
  }

  const brt = toBrazilWallClock(date);
  const addDays = brt.getUTCHours() >= TRIAL_FEEDBACK_END_HOUR ? 1 : 0;
  const targetBrtMs = Date.UTC(
    brt.getUTCFullYear(),
    brt.getUTCMonth(),
    brt.getUTCDate() + addDays,
    TRIAL_FEEDBACK_START_HOUR,
    0,
    0,
    0
  );
  return targetBrtMs + BRAZIL_OFFSET_MS;
}

/**
 * Retorna o início da janela 18h-20h BRT do dia seguinte.
 */
export function getNextDayFeedbackWindowStartMs(date: Date): number {
  const brt = toBrazilWallClock(date);
  const targetBrtMs = Date.UTC(
    brt.getUTCFullYear(),
    brt.getUTCMonth(),
    brt.getUTCDate() + 1,
    TRIAL_FEEDBACK_START_HOUR,
    0,
    0,
    0
  );
  return targetBrtMs + BRAZIL_OFFSET_MS;
}

/**
 * Gera intervalo aleatório entre `minMs` e `maxMs` para espaçar envios na fila.
 */
export function pickFeedbackSpacingMs(
  randomFn: () => number = Math.random
): number {
  const span = TRIAL_FEEDBACK_MAX_DELAY_MS - TRIAL_FEEDBACK_MIN_DELAY_MS;
  return Math.round(TRIAL_FEEDBACK_MIN_DELAY_MS + randomFn() * span);
}

/**
 * Calcula o próximo slot agendável respeitando:
 * - janela 18h-20h BRT (se passar das 20h, pula para 18h do próximo dia)
 * - espaçamento mínimo entre clientes consecutivos (sem mandar tudo de uma vez)
 */
export function computeNextFeedbackSlotTimestamp(params: {
  nowMs: number;
  previousSlotMs: number | null;
  spacingMs?: number;
  initialJitterMs?: number;
}): number {
  const {
    nowMs,
    previousSlotMs,
    spacingMs = TRIAL_FEEDBACK_MIN_DELAY_MS,
    initialJitterMs = 5_000,
  } = params;

  const anchorMs = getNextFeedbackWindowStartMs(new Date(nowMs));
  let candidateMs =
    previousSlotMs !== null && previousSlotMs >= anchorMs
      ? previousSlotMs + spacingMs
      : anchorMs + initialJitterMs;

  if (!isWithinTrialFeedbackWindow(new Date(candidateMs))) {
    const nextStartMs = getNextFeedbackWindowStartMs(new Date(candidateMs));
    candidateMs = nextStartMs + initialJitterMs;
  }

  return candidateMs;
}
