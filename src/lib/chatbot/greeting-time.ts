// Saudação pelo horário real de São Paulo, determinística.
// Caso 29/12: agente falou "ótima noite" às 13:43 — o prompt do chatbot
// não recebia data/hora nenhuma e a IA chutava o período.

export type GreetingPeriod = 'dia' | 'tarde' | 'noite';

export function saoPauloHour(now: Date = new Date()): number {
  const hour = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(now);
  return Number(hour) % 24;
}

export function greetingPeriodForHour(hour: number): GreetingPeriod {
  if (hour >= 5 && hour < 12) return 'dia';
  if (hour >= 12 && hour < 18) return 'tarde';
  return 'noite';
}

export function greetingForDate(now: Date = new Date()): string {
  const period = greetingPeriodForHour(saoPauloHour(now));
  return period === 'dia'
    ? 'Bom dia'
    : period === 'tarde'
      ? 'Boa tarde'
      : 'Boa noite';
}

export function buildCurrentTimeHint(now: Date = new Date()): string {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  return (
    `\n[DATA E HORA ATUAIS — America/Sao_Paulo]: ${formatted}. ` +
    `Saudação correta agora: "${greetingForDate(now)}". ` +
    'NUNCA use saudação de outro período (ex.: "boa noite" à tarde, ' +
    '"bom dia" à noite) nem deseje "ótima noite/dia/tarde" fora do período.\n'
  );
}

const WRONG_GREETINGS: Record<GreetingPeriod, RegExp[]> = {
  dia: [/\bboa tarde\b/gi, /\bboa noite\b/gi],
  tarde: [/\bbom dia\b/gi, /\bboa noite\b/gi],
  noite: [/\bbom dia\b/gi, /\bboa tarde\b/gi],
};

function matchCase(replacement: string, original: string): string {
  if (original === original.toUpperCase()) return replacement.toUpperCase();
  if (/^[A-ZÀ-Ú]/.test(original)) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement.toLowerCase();
}

// Trava: troca saudação de período errado pela correta, mesmo se a IA
// ignorar a dica do prompt. "Tenha uma ótima noite!" às 13h vira tarde.
export function enforceGreetingTime(
  text: string,
  now: Date = new Date()
): string {
  if (!text) return text;
  const period = greetingPeriodForHour(saoPauloHour(now));
  const greeting = greetingForDate(now);
  let out = text;
  for (const re of WRONG_GREETINGS[period]) {
    out = out.replace(re, (m) => matchCase(greeting, m));
  }
  // "ótimo dia / ótima tarde / ótima noite" (despedida) no período errado.
  out = out.replace(
    /(?<![\wÀ-ÿ])(ótim[oa]|excelente|boa|bom)\s+(dia|tarde|noite)\b/gi,
    (m, adj: string, noun: string) => {
      if (noun.toLowerCase() === period) return m;
      if (/^bo[am]$/i.test(adj)) return m; // já tratado acima
      const fixedAdj = period === 'dia' ? 'ótimo' : 'ótima';
      return matchCase(`${fixedAdj} ${period}`, m);
    }
  );
  return out;
}
