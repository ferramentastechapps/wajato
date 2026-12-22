import { redisConnection } from './redis';
import { logger } from './logger';

const TELEMETRY_TTL_SECONDS = 30 * 24 * 60 * 60;
const MAX_HEALTH_EVENTS = 50;

const UNREPLIED_PAUSED_AT_KEY = (instanceName: string) =>
  `chip:${instanceName}:unreplied_paused_at`;
const HEALTH_EVENTS_KEY = (instanceName: string) =>
  `chip:${instanceName}:health_events`;

export type ChipHealthEventType =
  | 'FAILURE'
  | 'UNREPLIED_PAUSE'
  | 'UNREPLIED_RESET'
  | 'HEALTH_RESTORED'
  | 'DISCONNECTED';

export type ChipHealthEventCategory =
  'LOGOUT' | 'TRANSIENT' | 'SEND_ERROR' | 'PAUSE' | 'RECOVERY';

export interface ChipHealthEvent {
  id: string;
  type: ChipHealthEventType;
  reason: string;
  delta: number;
  previousScore: number;
  newScore: number;
  timestamp: string;
  category?: ChipHealthEventCategory;
}

export async function recordChipUnrepliedPausedAt(
  instanceName: string,
  pausedAt: Date = new Date()
): Promise<void> {
  if (!instanceName || typeof redisConnection?.set !== 'function') return;
  try {
    await redisConnection.set(
      UNREPLIED_PAUSED_AT_KEY(instanceName),
      pausedAt.toISOString(),
      'EX',
      TELEMETRY_TTL_SECONDS,
      'NX'
    );
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao registrar horário da pausa:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function clearChipUnrepliedPausedAt(
  instanceName: string
): Promise<void> {
  if (!instanceName || typeof redisConnection?.del !== 'function') return;
  try {
    await redisConnection.del(UNREPLIED_PAUSED_AT_KEY(instanceName));
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao limpar horário da pausa:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function getChipUnrepliedPausedAt(
  instanceName: string
): Promise<string | null> {
  if (!instanceName || typeof redisConnection?.get !== 'function') return null;
  try {
    const val = await redisConnection.get(
      UNREPLIED_PAUSED_AT_KEY(instanceName)
    );
    return val || null;
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao consultar horário da pausa:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function recordChipHealthEvent(
  instanceName: string,
  event: Omit<ChipHealthEvent, 'id' | 'timestamp'> & { timestamp?: string }
): Promise<void> {
  if (
    !instanceName ||
    typeof redisConnection?.lpush !== 'function' ||
    typeof redisConnection?.ltrim !== 'function'
  ) {
    return;
  }
  try {
    const payload: ChipHealthEvent = {
      ...event,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: event.timestamp || new Date().toISOString(),
    };
    const key = HEALTH_EVENTS_KEY(instanceName);
    await redisConnection.lpush(key, JSON.stringify(payload));
    await redisConnection.ltrim(key, 0, MAX_HEALTH_EVENTS - 1);
    if (typeof redisConnection.expire === 'function') {
      await redisConnection.expire(key, TELEMETRY_TTL_SECONDS);
    }
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao registrar evento de saúde:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function getChipHealthEvents(
  instanceName: string,
  limit: number = 25
): Promise<ChipHealthEvent[]> {
  if (!instanceName || typeof redisConnection?.lrange !== 'function') return [];
  try {
    const rawItems = await redisConnection.lrange(
      HEALTH_EVENTS_KEY(instanceName),
      0,
      Math.max(0, limit - 1)
    );
    const parsed: ChipHealthEvent[] = [];
    for (const raw of rawItems) {
      try {
        const item = JSON.parse(raw) as ChipHealthEvent;
        if (item && typeof item.reason === 'string' && item.timestamp) {
          parsed.push(item);
        }
      } catch {
        // Ignora registros malformados no Redis
      }
    }
    return parsed;
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao ler eventos de saúde:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
    return [];
  }
}
