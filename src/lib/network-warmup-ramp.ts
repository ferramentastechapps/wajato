/**
 * Ramp do auto-aquecimento (network warmup) — regra do dono 2026-12-29:
 *
 * Conversas por chip sobem ALEATÓRIO, irregular de propósito:
 *   dias 1-3: só 1 conversa
 *   dia 4:    2 conversas
 *   dia 5:    nenhuma (descanso)
 *   dia 6:    1 conversa
 *   dia 7+:   aleatório (0 até o teto do dia), no máximo 12 chips
 *
 * O sorteio é determinístico por chip+dia (seed), então reagendar o
 * mesmo dia não muda o número nem duplica conversa.
 *
 * Teto GLOBAL: nunca mais de 150 mensagens/dia SOMANDO todos os chips
 * (não é 150 por conversa nem por chip).
 *
 * Horário de cada mensagem: aleatório entre 00:00 e 23:59 (São Paulo).
 */

export const MAX_CONTACTS_PER_CHIP = 12;
export const GLOBAL_DAILY_MESSAGE_CAP = 150;
export const MAX_MESSAGES_PER_PAIR_PER_DAY = 3;
/** @deprecated expansão fixa saiu; mantido p/ compatibilidade. */
export const EXPANSION_INTERVAL_DAYS = 2;

/** Hash estável (FNV-1a) p/ sorteio determinístico por seed. */
export function seededRandom(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  // Mistura final p/ distribuir melhor seeds parecidas.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  return (hash >>> 0) / 0xffffffff;
}

/** Dia do aquecimento (1 = primeiro dia), a partir do início. */
export function warmupDay(startedAt: Date, now: Date = new Date()): number {
  const elapsedMs = now.getTime() - startedAt.getTime();
  if (elapsedMs <= 0) return 1;
  return Math.floor(elapsedMs / (24 * 60 * 60 * 1000)) + 1;
}

/**
 * Quantas conversas (chips) o chip pode ter no dia.
 * `seedKey` = chip + data, p/ cada chip sortear o seu número no dia 7+.
 */
export function allowedContactsForDay(day: number, seedKey = ''): number {
  const safeDay = Math.max(1, Math.floor(day) || 1);
  if (safeDay <= 3) return 1;
  if (safeDay === 4) return 2;
  if (safeDay === 5) return 0;
  if (safeDay === 6) return 1;
  // Dia 7+: aleatório de 0 até o teto, que cresce até 12 chips.
  const ceiling = Math.min(MAX_CONTACTS_PER_CHIP, safeDay - 4);
  return Math.floor(seededRandom(`${seedKey}:contacts:${safeDay}`) * (ceiling + 1));
}

/** Mensagens por conversa/dia: 1 no começo, aleatório 1-3 depois. */
export function messagesPerPairForDay(day: number, seedKey = ''): number {
  const safeDay = Math.max(1, Math.floor(day) || 1);
  if (safeDay <= 6) return 1;
  return (
    1 +
    Math.floor(
      seededRandom(`${seedKey}:msgs:${safeDay}`) * MAX_MESSAGES_PER_PAIR_PER_DAY
    )
  );
}

/**
 * Escolhe as conversas do dia: subconjunto aleatório (seed chip+data)
 * dos contatos conhecidos, no máximo o permitido — estado antigo com
 * malha completa volta pro ramp em vez de seguir inundando.
 */
export function selectActiveContacts<T>(
  contacts: T[],
  day: number,
  seedKey = ''
): T[] {
  const allowed = allowedContactsForDay(day, seedKey);
  if (allowed <= 0) return [];
  const shuffled = [...contacts].sort(
    (a, b) =>
      seededRandom(`${seedKey}:pick:${String(a)}`) -
      seededRandom(`${seedKey}:pick:${String(b)}`)
  );
  return shuffled.slice(0, allowed);
}

/**
 * Reparte o teto global do dia entre os chips (round-robin justo):
 * a soma das mensagens agendadas NUNCA passa de `cap`, entre todos.
 */
export function allocateGlobalBudget(
  requested: number[],
  cap: number = GLOBAL_DAILY_MESSAGE_CAP
): number[] {
  const granted = requested.map(() => 0);
  let remaining = Math.max(0, Math.floor(cap));
  let progressed = true;
  while (remaining > 0 && progressed) {
    progressed = false;
    for (let i = 0; i < requested.length && remaining > 0; i++) {
      if (granted[i] < requested[i]) {
        granted[i] += 1;
        remaining -= 1;
        progressed = true;
      }
    }
  }
  return granted;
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

/**
 * Horário aleatório do dia (00:00-23:59, São Paulo) p/ uma mensagem.
 * Se o sorteio cair no passado, empurra p/ um horário aleatório entre
 * agora e 23:59 — nunca dispara rajada de mensagens atrasadas.
 */
export function randomTimestampToday(
  dayKey: string,
  seedKey: string,
  now: Date = new Date()
): number {
  // São Paulo é UTC-3 sem horário de verão desde 2019.
  const dayStart = new Date(`${dayKey}T00:00:00-03:00`).getTime();
  const dayEnd = dayStart + 24 * 60 * 60 * 1000 - 1000;
  const drawn =
    dayStart + Math.floor(seededRandom(`${seedKey}:time`) * 24 * 60 * 60) * 1000;
  const floor = now.getTime() + 60 * 1000;
  if (drawn >= floor) return drawn;
  if (floor >= dayEnd) return floor;
  return floor + Math.floor(seededRandom(`${seedKey}:time-late`) * (dayEnd - floor));
}
