/**
 * warmup-rate-limiter.ts
 * Rate limiter por instância do WhatsApp usando Redis.
 *
 * v3.0 — Melhorias críticas:
 * - Janela deslizante REAL com Redis Sorted Set (ZADD + ZREMRANGEBYSCORE + ZCARD)
 *   Elimina o bug da hora fixa UTC onde era possível enviar 60+60=120 mensagens
 *   em 2 minutos na virada de hora.
 * - Operação de registro+verificação mais segura e atômica por design.
 */

import { redisConnection } from './redis';
import { logger } from './logger';

const SLOT_TTL_SECONDS = 120; // Slot expira em 2 minutos se não liberado
const SLIDING_WINDOW_SECONDS = 3600; // Janela deslizante de 60 minutos
export const MAX_MSGS_PER_INSTANCE_PER_HOUR = 60; // Limite real por 60 min corridos
const LAST_USED_TTL_SECONDS = 7 * 24 * 60 * 60;

export type ChipTrafficCategory = 'CAMPAIGN' | 'WARMUP';

const INSTANCE_COOLDOWN_KEY = (instance: string) =>
  `warmup:instance:lock:${instance}`;
const INSTANCE_DAILY_KEY = (instance: string, date: string) =>
  `warmup:instance:daily:${instance}:${date}`;
const INSTANCE_CATEGORY_DAILY_KEY = (
  instance: string,
  category: ChipTrafficCategory,
  date: string
) => `chip:${category.toLowerCase()}:daily:${instance}:${date}`;
const INSTANCE_SLIDING_KEY = (instance: string) =>
  `warmup:instance:sliding:${instance}`;
const INSTANCE_LAST_USED_KEY = (instance: string) =>
  `chip:rotation:last_used:${instance}`;

/**
 * Retorna a data atual no fuso de Brasília (UTC-3) no formato YYYY-MM-DD,
 * evitando virada antecipada de contador às 21h BRT.
 */
export function getTodayBRT(now: Date = new Date()): string {
  return new Date(now.getTime() - 3 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];
}

// ─── Mutex de instância (1 envio por vez por chip) ───────────────────────────

/**
 * Tenta adquirir o slot de envio para uma instância.
 * Se outra campanha está usando a instância, retorna false.
 * Usa SET NX EX para garantir atomicidade total.
 */
export async function acquireInstanceSlot(
  instanceName: string
): Promise<boolean> {
  const key = INSTANCE_COOLDOWN_KEY(instanceName);
  const result = await redisConnection.set(
    key,
    '1',
    'EX',
    SLOT_TTL_SECONDS,
    'NX'
  );
  return result === 'OK';
}

/**
 * Libera o slot da instância após envio concluído.
 */
export async function releaseInstanceSlot(instanceName: string): Promise<void> {
  await redisConnection.del(INSTANCE_COOLDOWN_KEY(instanceName));
}

// ─── Contador diário (persiste 25h para análise) ─────────────────────────────

/**
 * Registra uma mensagem enviada no contador diário da instância.
 * Retorna o total de mensagens enviadas hoje.
 */
export async function recordInstanceMessage(
  instanceName: string
): Promise<number> {
  const today = getTodayBRT();
  const key = INSTANCE_DAILY_KEY(instanceName, today);
  const count = await redisConnection.incr(key);
  if (count === 1) {
    // TTL de 25 horas garante limpeza automática após o dia
    await redisConnection.expire(key, 25 * 60 * 60);
  }
  return count;
}

/**
 * Retorna o número de mensagens enviadas hoje pela instância.
 */
export async function getInstanceDailyCount(
  instanceName: string,
  now: Date = new Date()
): Promise<number> {
  const today = getTodayBRT(now);
  const key = INSTANCE_DAILY_KEY(instanceName, today);
  const val = await redisConnection.get(key);
  return val ? parseInt(val, 10) : 0;
}

/**
 * Registra uma mensagem enviada hoje na categoria específica ('CAMPAIGN' ou 'WARMUP').
 */
export async function recordChipCategoryDailyMessage(
  instanceName: string,
  category: ChipTrafficCategory
): Promise<number> {
  const today = getTodayBRT();
  const key = INSTANCE_CATEGORY_DAILY_KEY(instanceName, category, today);
  const count = await redisConnection.incr(key);
  if (count === 1) {
    // Mantém 49h para o rollover do dia seguinte sempre ler o total real de ontem
    await redisConnection.expire(key, 49 * 60 * 60);
  }
  return count;
}

/**
 * Retorna o número de mensagens enviadas hoje pela instância em uma categoria ('CAMPAIGN' ou 'WARMUP').
 */
export async function getChipCategoryDailyCount(
  instanceName: string,
  category: ChipTrafficCategory,
  now: Date = new Date()
): Promise<number> {
  const today = getTodayBRT(now);
  const key = INSTANCE_CATEGORY_DAILY_KEY(instanceName, category, today);
  const val = await redisConnection.get(key);
  return val ? parseInt(val, 10) : 0;
}

// ─── Janela deslizante real (Sliding Window — Redis Sorted Set) ───────────────

/**
 * Verifica se a instância está dentro do limite de 60 msgs/60min corridos.
 *
 * Usa Redis Sorted Set onde:
 *   score = timestamp Unix em ms do envio
 *   member = UUID único do envio
 *
 * A janela remove automaticamente eventos anteriores a (agora - 60min),
 * garantindo que o limite seja sempre calculado sobre os últimos 60 minutos
 * REAIS, sem o bug de virada de hora do contador fixo.
 */
export async function isInstanceWithinHourlyLimit(
  instanceName: string
): Promise<boolean> {
  const key = INSTANCE_SLIDING_KEY(instanceName);
  const now = Date.now();
  const windowStart = now - SLIDING_WINDOW_SECONDS * 1000;

  // Remove entradas antigas fora da janela de 60 min
  await redisConnection.zremrangebyscore(key, '-inf', windowStart);

  // Conta mensagens na janela atual
  const count = await redisConnection.zcard(key);
  return count < MAX_MSGS_PER_INSTANCE_PER_HOUR;
}

/**
 * Registra uma mensagem na janela deslizante da instância.
 * Deve ser chamado APÓS o envio bem-sucedido, junto com recordInstanceMessage.
 */
export async function recordInstanceHourlyMessage(
  instanceName: string
): Promise<void> {
  const key = INSTANCE_SLIDING_KEY(instanceName);
  const now = Date.now();
  const member = `${now}-${Math.random().toString(36).slice(2, 9)}`;

  // Adiciona o evento com score = timestamp atual
  await redisConnection.zadd(key, now, member);

  // TTL de 2 horas garante limpeza automática (janela máxima é 60 min)
  await redisConnection.expire(key, SLIDING_WINDOW_SECONDS * 2);
}

/**
 * Retorna o número de mensagens enviadas nos últimos 60 minutos pela instância.
 * Útil para exibir no dashboard de saúde dos chips.
 */
export async function getInstanceHourlyCount(
  instanceName: string
): Promise<number> {
  const key = INSTANCE_SLIDING_KEY(instanceName);
  const windowStart = Date.now() - SLIDING_WINDOW_SECONDS * 1000;

  // Limpa entradas antigas
  await redisConnection.zremrangebyscore(key, '-inf', windowStart);

  return redisConnection.zcard(key);
}

// ─── Controle de rodízio (LRU) e registro unificado de tráfego ────────────────

/**
 * Registra o timestamp (ms) do último uso/envio do chip para rodízio LRU.
 */
export async function recordChipLastUsed(
  instanceName: string,
  timestampMs: number = Date.now()
): Promise<void> {
  if (!instanceName) return;
  try {
    await redisConnection.set(
      INSTANCE_LAST_USED_KEY(instanceName),
      String(timestampMs),
      'EX',
      LAST_USED_TTL_SECONDS
    );
  } catch {
    // Ignora silenciosamente se Redis oscilar
  }
}

/**
 * Retorna o timestamp (ms) do último uso/envio do chip (0 se não houver registro).
 */
export async function getChipLastUsedAt(instanceName: string): Promise<number> {
  if (!instanceName) return 0;
  try {
    const val = await redisConnection.get(INSTANCE_LAST_USED_KEY(instanceName));
    if (!val) return 0;
    const parsed = parseInt(val, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

/**
 * Registra uma mensagem real enviada pela instância nos contadores diário, horário (janela deslizante)
 * e no timestamp de último envio (usado no rodízio e na tela de Conexões).
 */
export async function recordOutboundTraffic(
  instanceName: string
): Promise<void> {
  if (!instanceName) return;
  try {
    await Promise.all([
      recordInstanceMessage(instanceName),
      recordInstanceHourlyMessage(instanceName),
      recordChipLastUsed(instanceName),
    ]);
  } catch (err: unknown) {
    logger.warn('[RateLimiter] Erro ao registrar tráfego de saída:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
