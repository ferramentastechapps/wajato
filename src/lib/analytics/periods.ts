const BRAZIL_TZ = 'America/Sao_Paulo';

export type AnalyticsPeriod = '1' | '7' | '30' | '90' | '365' | 'all';

export interface AnalyticsPeriodOption {
  value: AnalyticsPeriod;
  label: string;
  shortLabel: string;
}

export const ANALYTICS_PERIOD_OPTIONS: AnalyticsPeriodOption[] = [
  { value: '1', label: 'Dia (Hoje)', shortLabel: 'Dia' },
  { value: '7', label: 'Semana (7 dias)', shortLabel: 'Semana' },
  { value: '30', label: 'Mês (30 dias)', shortLabel: 'Mês' },
  { value: '90', label: '90 dias', shortLabel: '90 dias' },
  { value: '365', label: '1 ano', shortLabel: '1 ano' },
  { value: 'all', label: 'Todo o período', shortLabel: 'Tudo' },
];

export function parseAnalyticsPeriod(
  raw: string | null | undefined
): AnalyticsPeriod {
  if (
    raw === '1' ||
    raw === '7' ||
    raw === '30' ||
    raw === '90' ||
    raw === '365' ||
    raw === 'all'
  ) {
    return raw;
  }
  return 'all';
}

export function getAnalyticsPeriodDays(period: AnalyticsPeriod): number | null {
  if (period === 'all') return null;
  const num = parseInt(period, 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function getBrazilDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BRAZIL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const read = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value || 0);

  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Calcula a data inicial (00:00:00 no fuso America/Sao_Paulo) correspondente ao período.
 * Ex.: '1' => início do dia atual em Brasília; '7' => 7 dias incluindo hoje.
 */
export function buildPeriodSinceDate(
  period: AnalyticsPeriod,
  now: Date = new Date()
): Date | null {
  const numDays = getAnalyticsPeriodDays(period);
  if (numDays === null) return null;

  const { year, month, day } = getBrazilDateParts(now);
  const shifted = new Date(Date.UTC(year, month - 1, day - (numDays - 1)));
  const sy = shifted.getUTCFullYear();
  const sm = pad2(shifted.getUTCMonth() + 1);
  const sd = pad2(shifted.getUTCDate());
  return new Date(`${sy}-${sm}-${sd}T00:00:00-03:00`);
}

export function getAnalyticsPeriodLabel(period: AnalyticsPeriod): string {
  return (
    ANALYTICS_PERIOD_OPTIONS.find((o) => o.value === period)?.label ??
    'Todo o período'
  );
}
