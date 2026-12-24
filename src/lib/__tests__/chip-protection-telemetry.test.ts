import { beforeEach, describe, expect, it, vi } from 'vitest';

const redisMocks = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  del: vi.fn(),
  lpush: vi.fn(),
  ltrim: vi.fn(),
  lrange: vi.fn(),
  expire: vi.fn(),
}));

vi.mock('@/lib/redis', () => ({
  redisConnection: redisMocks,
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

import {
  clearChipDailyLimitPausedAt,
  clearChipUnrepliedPausedAt,
  getChipDailyLimitPausedAt,
  getChipHealthEvents,
  getChipUnrepliedPausedAt,
  recordChipDailyLimitPausedAt,
  recordChipHealthEvent,
  recordChipUnrepliedPausedAt,
} from '../chip-protection-telemetry';

describe('chip-protection-telemetry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registra, lê e limpa o horário da pausa por falta de resposta com NX', async () => {
    const pausedDate = new Date('2026-12-22T17:10:00.000Z');
    redisMocks.set.mockResolvedValueOnce('OK');
    await recordChipUnrepliedPausedAt('alan', pausedDate);

    expect(redisMocks.set).toHaveBeenCalledWith(
      'chip:alan:unreplied_paused_at',
      '2026-12-22T17:10:00.000Z',
      'EX',
      30 * 24 * 60 * 60,
      'NX'
    );

    redisMocks.get.mockResolvedValueOnce('2026-12-22T17:10:00.000Z');
    const fetched = await getChipUnrepliedPausedAt('alan');
    expect(fetched).toBe('2026-12-22T17:10:00.000Z');

    redisMocks.del.mockResolvedValueOnce(1);
    await clearChipUnrepliedPausedAt('alan');
    expect(redisMocks.del).toHaveBeenCalledWith(
      'chip:alan:unreplied_paused_at'
    );
  });

  it('registra e retorna eventos de saúde limitando lista a 50 entradas', async () => {
    redisMocks.lpush.mockResolvedValueOnce(1);
    redisMocks.ltrim.mockResolvedValueOnce('OK');
    redisMocks.expire.mockResolvedValueOnce(1);

    await recordChipHealthEvent('michelle', {
      type: 'FAILURE',
      reason: 'Timeout',
      delta: -3,
      previousScore: 55,
      newScore: 52,
      category: 'SEND_ERROR',
      timestamp: '2026-12-22T17:15:00.000Z',
    });

    expect(redisMocks.lpush).toHaveBeenCalledWith(
      'chip:michelle:health_events',
      expect.stringContaining('"reason":"Timeout"')
    );
    expect(redisMocks.ltrim).toHaveBeenCalledWith(
      'chip:michelle:health_events',
      0,
      49
    );

    redisMocks.lrange.mockResolvedValueOnce([
      JSON.stringify({
        id: '1',
        type: 'FAILURE',
        reason: 'Timeout',
        delta: -3,
        previousScore: 55,
        newScore: 52,
        timestamp: '2026-12-22T17:15:00.000Z',
      }),
      'corrupted-json',
    ]);

    const events = await getChipHealthEvents('michelle', 10);
    expect(events).toHaveLength(1);
    expect(events[0].reason).toBe('Timeout');
  });

  it('registra, lê e limpa o horário da pausa por limite diário usando dia BRT e NX', async () => {
    const pausedDate = new Date('2026-12-24T22:31:00.000Z'); // 19:31 BRT em 24/12
    redisMocks.set.mockResolvedValueOnce('OK');
    await recordChipDailyLimitPausedAt('caio', pausedDate);

    expect(redisMocks.set).toHaveBeenCalledWith(
      'chip:caio:daily_limit_paused_at:2026-12-24',
      '2026-12-24T22:31:00.000Z',
      'EX',
      25 * 60 * 60,
      'NX'
    );

    redisMocks.get.mockResolvedValueOnce('2026-12-24T22:31:00.000Z');
    const fetched = await getChipDailyLimitPausedAt('caio', pausedDate);
    expect(fetched).toBe('2026-12-24T22:31:00.000Z');

    redisMocks.del.mockResolvedValueOnce(1);
    await clearChipDailyLimitPausedAt('caio', pausedDate);
    expect(redisMocks.del).toHaveBeenCalledWith(
      'chip:caio:daily_limit_paused_at:2026-12-24'
    );
  });

  it('não propaga erro se o Redis falhar', async () => {
    redisMocks.get.mockRejectedValueOnce(new Error('Redis offline'));
    redisMocks.lrange.mockRejectedValueOnce(new Error('Redis offline'));

    await expect(getChipUnrepliedPausedAt('alan')).resolves.toBeNull();
    await expect(getChipHealthEvents('michelle')).resolves.toEqual([]);
  });
});
