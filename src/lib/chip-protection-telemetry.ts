import { redisConnection } from './redis';
import { logger } from './logger';

const TELEMETRY_TTL_SECONDS = 30 * 24 * 60 * 60;
const MAX_HEALTH_EVENTS = 50;

const UNREPLIED_PAUSED_AT_KEY = (instanceName: string) =>
  `chip:${instanceName}:unreplied_paused_at`;
const DAILY_LIMIT_PAUSED_AT_KEY = (instanceName: string, dateBRT: string) =>
  `chip:${instanceName}:daily_limit_paused_at:${dateBRT}`;
const HEALTH_EVENTS_KEY = (instanceName: string) =>
  `chip:${instanceName}:health_events`;
const DISCONNECT_ALERT_COOLDOWN_KEY = (instanceName: string) =>
  `chip:${instanceName}:disconnect_alert_cooldown`;
const PRE_DISCONNECT_ALERT_COOLDOWN_KEY = (instanceName: string) =>
  `chip:${instanceName}:pre_disconnect_alert_cooldown`;
const DAILY_LIMIT_PAUSE_TTL_SECONDS = 25 * 60 * 60;
const DISCONNECT_ALERT_COOLDOWN_SECONDS = 30 * 60;
const PRE_DISCONNECT_HIGH_COOLDOWN_SECONDS = 4 * 60 * 60;
const PRE_DISCONNECT_CRITICAL_COOLDOWN_SECONDS = 2 * 60 * 60;

function getDateBRT(now: Date = new Date()): string {
  return new Date(now.getTime() - 3 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];
}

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
): Promise<boolean> {
  if (!instanceName || typeof redisConnection?.set !== 'function') return false;
  try {
    const result = await redisConnection.set(
      UNREPLIED_PAUSED_AT_KEY(instanceName),
      pausedAt.toISOString(),
      'EX',
      TELEMETRY_TTL_SECONDS,
      'NX'
    );
    return result === 'OK';
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao registrar horário da pausa:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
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

export async function recordChipDailyLimitPausedAt(
  instanceName: string,
  pausedAt: Date = new Date()
): Promise<boolean> {
  if (!instanceName || typeof redisConnection?.set !== 'function') return false;
  try {
    const dateBRT = getDateBRT(pausedAt);
    const result = await redisConnection.set(
      DAILY_LIMIT_PAUSED_AT_KEY(instanceName, dateBRT),
      pausedAt.toISOString(),
      'EX',
      DAILY_LIMIT_PAUSE_TTL_SECONDS,
      'NX'
    );
    return result === 'OK';
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao registrar pausa por limite diário:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

export async function clearChipDailyLimitPausedAt(
  instanceName: string,
  now: Date = new Date()
): Promise<void> {
  if (!instanceName || typeof redisConnection?.del !== 'function') return;
  try {
    await redisConnection.del(
      DAILY_LIMIT_PAUSED_AT_KEY(instanceName, getDateBRT(now))
    );
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao limpar pausa por limite diário:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function getChipDailyLimitPausedAt(
  instanceName: string,
  now: Date = new Date()
): Promise<string | null> {
  if (!instanceName || typeof redisConnection?.get !== 'function') return null;
  try {
    const val = await redisConnection.get(
      DAILY_LIMIT_PAUSED_AT_KEY(instanceName, getDateBRT(now))
    );
    return val || null;
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao consultar pausa por limite diário:', {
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

export async function claimChipDisconnectAlertCooldown(
  instanceName: string,
  ttlSeconds: number = DISCONNECT_ALERT_COOLDOWN_SECONDS
): Promise<boolean> {
  if (!instanceName || typeof redisConnection?.set !== 'function') return true;
  try {
    const res = await redisConnection.set(
      DISCONNECT_ALERT_COOLDOWN_KEY(instanceName),
      '1',
      'EX',
      ttlSeconds,
      'NX'
    );
    return res === 'OK';
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao registrar cooldown de alerta:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
    return true;
  }
}

export async function clearChipDisconnectAlertCooldown(
  instanceName: string
): Promise<void> {
  if (!instanceName || typeof redisConnection?.del !== 'function') return;
  try {
    await redisConnection.del(DISCONNECT_ALERT_COOLDOWN_KEY(instanceName));
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao limpar cooldown de alerta:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function claimPreDisconnectAlertCooldown(
  instanceName: string,
  level: 'HIGH' | 'CRITICAL'
): Promise<boolean> {
  if (
    !instanceName ||
    typeof redisConnection?.get !== 'function' ||
    typeof redisConnection?.set !== 'function'
  ) {
    return true;
  }
  const key = PRE_DISCONNECT_ALERT_COOLDOWN_KEY(instanceName);
  const ttlSeconds =
    level === 'CRITICAL'
      ? PRE_DISCONNECT_CRITICAL_COOLDOWN_SECONDS
      : PRE_DISCONNECT_HIGH_COOLDOWN_SECONDS;
  try {
    const previous = await redisConnection.get(key);
    if (previous === 'CRITICAL') return false;
    if (previous === 'HIGH' && level === 'HIGH') return false;
    await redisConnection.set(key, level, 'EX', ttlSeconds);
    return true;
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao registrar cooldown pré-desconexão:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
    return true;
  }
}

export async function clearPreDisconnectAlertCooldown(
  instanceName: string
): Promise<void> {
  if (!instanceName || typeof redisConnection?.del !== 'function') return;
  try {
    await redisConnection.del(PRE_DISCONNECT_ALERT_COOLDOWN_KEY(instanceName));
  } catch (err: unknown) {
    logger.warn('[ChipTelemetry] Falha ao limpar cooldown pré-desconexão:', {
      instanceName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
