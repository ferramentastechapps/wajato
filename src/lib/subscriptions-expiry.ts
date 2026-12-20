const BRAZIL_TZ = 'America/Sao_Paulo';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getBrazilDateTimeParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BRAZIL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const read = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value || 0);

  const rawHour = read('hour');
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: read('minute'),
  };
}

/**
 * Normaliza qualquer Date para o final do mesmo dia em Brasília (`23:59:59-03:00`).
 */
export function toEndOfDayBRT(date: Date): Date {
  const { year, month, day } = getBrazilDateTimeParts(date);
  return new Date(`${year}-${pad2(month)}-${pad2(day)}T23:59:59-03:00`);
}

/**
 * Soma `months` meses calendário a partir da data em Brasília (`America/Sao_Paulo`)
 * e fixa o vencimento no final do dia (`23:59:59-03:00`).
 */
export function addMonthsEndOfDayBRT(baseDate: Date, months: number): Date {
  const { year, month, day } = getBrazilDateTimeParts(baseDate);
  const targetZeroMonth = month - 1 + months;
  const targetYear = year + Math.floor(targetZeroMonth / 12);
  const targetMonthIndex = ((targetZeroMonth % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  return new Date(
    `${targetYear}-${pad2(targetMonthIndex + 1)}-${pad2(clampedDay)}T23:59:59-03:00`
  );
}

/**
 * Formata Date/ISO como `YYYY-MM-DDTHH:mm` no fuso de Brasília (`America/Sao_Paulo`)
 * para inputs `<input type="datetime-local">`.
 */
export function formatDatetimeLocalBRT(isoOrDate: string | Date): string {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (isNaN(d.getTime())) return '';
  const { year, month, day, hour, minute } = getBrazilDateTimeParts(d);
  return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}`;
}

/**
 * Retorna true quando uma assinatura paga (`active`) já ultrapassou `expiresAt`.
 * Assinaturas `trial` mantêm status `trial` até serem convertidas ou tratadas pelos fluxos de teste.
 */
export function isPaidSubscriptionExpired(
  status: string,
  expiresAt: Date | string,
  nowMs: number = Date.now()
): boolean {
  if (status !== 'active') return false;
  const target =
    expiresAt instanceof Date
      ? expiresAt.getTime()
      : new Date(expiresAt).getTime();
  return !Number.isNaN(target) && target <= nowMs;
}

/**
 * Resolve o status efetivo da assinatura considerando a data de vencimento.
 */
export function getEffectiveSubscriptionStatus(
  status: string,
  expiresAt: Date | string,
  nowMs: number = Date.now()
): string {
  return isPaidSubscriptionExpired(status, expiresAt, nowMs)
    ? 'expired'
    : status;
}
