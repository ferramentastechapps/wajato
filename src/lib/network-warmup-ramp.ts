/**
 * Ramp do auto-aquecimento (network warmup).
 *
 * Regra do dono (2026-12-29, depois de um chip cair): começar com
 * UMA conversa só e subir aos poucos — nunca todas de uma vez.
 *
 * Dia 1-2: 1 contato, 1 mensagem por par/dia
 * Dia 3-4: 2 contatos, 2 mensagens por par/dia
 * Dia 5-6: 3 contatos, 3 mensagens por par/dia (teto de mensagens)
 * Depois: +1 contato a cada 2 dias, mensagens seguem no teto.
 */

export const EXPANSION_INTERVAL_DAYS = 2;
export const MAX_MESSAGES_PER_PAIR_PER_DAY = 3;

/** Dia do aquecimento (1 = primeiro dia), a partir do início. */
export function warmupDay(startedAt: Date, now: Date = new Date()): number {
  const elapsedMs = now.getTime() - startedAt.getTime();
  if (elapsedMs <= 0) return 1;
  return Math.floor(elapsedMs / (24 * 60 * 60 * 1000)) + 1;
}

/** Quantas conversas (contatos) o chip pode ter no dia informado. */
export function allowedContactsForDay(day: number): number {
  const safeDay = Math.max(1, Math.floor(day) || 1);
  return 1 + Math.floor((safeDay - 1) / EXPANSION_INTERVAL_DAYS);
}

/** Quantas mensagens por par/dia no dia informado. */
export function messagesPerPairForDay(day: number): number {
  return Math.min(MAX_MESSAGES_PER_PAIR_PER_DAY, allowedContactsForDay(day));
}

/**
 * Recorta a lista de contatos ao permitido no dia — estado antigo
 * (malha completa de uma vez) volta pro ramp em vez de seguir inundando.
 */
export function selectActiveContacts<T>(contacts: T[], day: number): T[] {
  return contacts.slice(0, allowedContactsForDay(day));
}

/** Data (AAAA-MM-DD) no fuso de São Paulo, p/ agendar 1x por dia. */
export function warmupDateKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
