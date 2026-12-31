import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ensureDailyChipCountersReset,
  resetDailyMsgCounters,
} from '../chip-router';
import { prisma } from '../prisma';
import { redisConnection } from '../redis';

vi.mock('../evolution/instance-lifecycle', () => ({
  getConnectionState: vi.fn().mockResolvedValue('CONNECTED'),
}));

vi.mock('../redis', () => ({
  redisConnection: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    del: vi.fn().mockResolvedValue(1),
    incr: vi.fn(),
    expire: vi.fn(),
    zremrangebyscore: vi.fn().mockResolvedValue(0),
    zcard: vi.fn().mockResolvedValue(0),
  },
}));

vi.mock('../prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
  },
}));

type WhatsAppInstanceRow = NonNullable<
  Awaited<ReturnType<typeof prisma.whatsAppInstance.findMany>>
>[number];

const makeInstance = (
  overrides: Partial<WhatsAppInstanceRow> = {}
): WhatsAppInstanceRow => ({
  id: '1',
  name: 'chip-1',
  status: 'CONNECTED',
  phone: '123',
  qrCode: null,
  profileName: null,
  profilePicUrl: null,
  proxy: null,
  dailyMsgCount: 0,
  campaignDailyMsgCount: 0,
  warmupDailyMsgCount: 0,
  healthScore: 100,
  unrepliedMsgCount: 0,
  maxUnrepliedLimit: 20,
  unrepliedBlockEnabled: true,
  allowCampaigns: true,
  maxDailyLimit: 200,
  dailyLimitToday: 200,
  campaignDailyLimit: 200,
  warmupDailyLimit: 100,
  inheritPreviousDayLimits: false,
  autoWarmup: false,
  warmupStage: 'FOUNDATION',
  companyId: null,
  autoWarmup: false,
  isOfficial: false,
  updatedAt: new Date(),
  ...overrides,
});

describe('chip-router daily reset (BRT)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(redisConnection.get).mockResolvedValue(null);
    vi.mocked(redisConnection.set).mockResolvedValue('OK');
    vi.mocked(redisConnection.del).mockResolvedValue(1);
  });

  it('sincroniza dailyMsgCount com o contador de hoje em BRT no Redis e registra a data do reset', async () => {
    const now = new Date('2026-12-19T13:35:00.000Z'); // 10:35 BRT
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
      makeInstance({ id: 'id-marcelo', name: 'marcelo', maxDailyLimit: 200 }),
      makeInstance({ id: 'id-mara', name: 'mara', maxDailyLimit: 200 }),
    ]);
    vi.mocked(redisConnection.get)
      .mockResolvedValueOnce('9')
      .mockResolvedValueOnce(null);
    vi.mocked(prisma.whatsAppInstance.update).mockResolvedValue(makeInstance());

    const ok = await resetDailyMsgCounters(now);

    expect(ok).toBe(true);
    expect(prisma.whatsAppInstance.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'id-marcelo' },
      data: expect.objectContaining({
        dailyMsgCount: 9,
        dailyLimitToday: expect.any(Number),
      }),
    });
    expect(prisma.whatsAppInstance.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'id-mara' },
      data: expect.objectContaining({
        dailyMsgCount: 0,
        dailyLimitToday: expect.any(Number),
      }),
    });
    expect(redisConnection.set).toHaveBeenCalledWith(
      'chip:daily_reset:last_date_brt',
      '2026-12-19',
      'EX',
      7 * 24 * 60 * 60
    );
  });

  it('não marca data do reset se o banco falhar ao atualizar', async () => {
    const now = new Date('2026-12-19T13:35:00.000Z');
    vi.mocked(prisma.whatsAppInstance.findMany).mockRejectedValueOnce(
      new Error('database system is starting up')
    );

    const ok = await resetDailyMsgCounters(now);

    expect(ok).toBe(false);
    expect(redisConnection.set).not.toHaveBeenCalledWith(
      'chip:daily_reset:last_date_brt',
      expect.anything(),
      expect.anything(),
      expect.anything()
    );
  });

  it('pula o reset quando o dia BRT atual já foi resetado', async () => {
    // 2026-12-19T02:30:00Z = 2026-12-18 23:30 BRT (ainda dia 18 no Brasil)
    const now = new Date('2026-12-19T02:30:00.000Z');
    vi.mocked(redisConnection.get).mockResolvedValueOnce('2026-12-18');

    const didReset = await ensureDailyChipCountersReset(now);

    expect(didReset).toBe(false);
    expect(prisma.whatsAppInstance.findMany).not.toHaveBeenCalled();
  });

  it('executa reset de recuperação após 00:05 BRT quando último reset foi no dia anterior BRT', async () => {
    const now = new Date('2026-12-19T13:35:00.000Z'); // 10:35 BRT
    vi.mocked(redisConnection.get)
      .mockResolvedValueOnce('2026-12-18')
      .mockResolvedValueOnce('2026-12-18')
      .mockResolvedValueOnce('9');
    vi.mocked(redisConnection.set).mockResolvedValue('OK');
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
      makeInstance({ id: 'id-marcelo', name: 'marcelo', maxDailyLimit: 200 }),
    ]);
    vi.mocked(prisma.whatsAppInstance.update).mockResolvedValueOnce(
      makeInstance()
    );

    const didReset = await ensureDailyChipCountersReset(now);

    expect(didReset).toBe(true);
    expect(prisma.whatsAppInstance.update).toHaveBeenCalledWith({
      where: { id: 'id-marcelo' },
      data: expect.objectContaining({ dailyMsgCount: 9 }),
    });
    expect(redisConnection.del).toHaveBeenCalledWith('chip:daily_reset:lock');
  });

  it('não executa reset se outro worker já segurou o lock', async () => {
    const now = new Date('2026-12-19T13:35:00.000Z');
    vi.mocked(redisConnection.get).mockResolvedValueOnce('2026-12-18');
    vi.mocked(redisConnection.set).mockResolvedValueOnce(null);

    const didReset = await ensureDailyChipCountersReset(now);

    expect(didReset).toBe(false);
    expect(prisma.whatsAppInstance.findMany).not.toHaveBeenCalled();
  });

  it('inicia campaignDailyLimit e warmupDailyLimit com o enviado ontem quando inheritPreviousDayLimits está ativo', async () => {
    const now = new Date('2026-12-19T13:35:00.000Z'); // 10:35 BRT (ontem = 2026-12-18)
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
      makeInstance({
        id: 'id-chip-auto',
        name: 'chip-auto',
        maxDailyLimit: 200,
        campaignDailyLimit: 67,
        warmupDailyLimit: 50,
        campaignDailyMsgCount: 42,
        warmupDailyMsgCount: 31,
        inheritPreviousDayLimits: true,
      }),
    ]);

    vi.mocked(redisConnection.get).mockImplementation(async (key) => {
      const k = String(key);
      if (k === 'chip:daily_reset:last_date_brt') return '2026-12-18';
      if (k === 'chip:campaign:daily:chip-auto:2026-12-18') return '48';
      if (k === 'chip:warmup:daily:chip-auto:2026-12-18') return '29';
      return null;
    });
    vi.mocked(prisma.whatsAppInstance.update).mockResolvedValue(makeInstance());

    const ok = await resetDailyMsgCounters(now);

    expect(ok).toBe(true);
    expect(prisma.whatsAppInstance.update).toHaveBeenCalledWith({
      where: { id: 'id-chip-auto' },
      data: expect.objectContaining({
        dailyMsgCount: 0,
        campaignDailyMsgCount: 0,
        warmupDailyMsgCount: 0,
        campaignDailyLimit: 48,
        warmupDailyLimit: 31,
      }),
    });
  });

  it('mantém os limites atuais quando ontem teve 0 envios mesmo com inheritPreviousDayLimits ativo', async () => {
    const now = new Date('2026-12-19T13:35:00.000Z');
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
      makeInstance({
        id: 'id-chip-zero',
        name: 'chip-zero',
        maxDailyLimit: 200,
        campaignDailyLimit: 67,
        warmupDailyLimit: 50,
        campaignDailyMsgCount: 0,
        warmupDailyMsgCount: 18,
        inheritPreviousDayLimits: true,
      }),
    ]);

    vi.mocked(redisConnection.get).mockImplementation(async (key) => {
      if (String(key) === 'chip:daily_reset:last_date_brt') return '2026-12-18';
      return null;
    });
    vi.mocked(prisma.whatsAppInstance.update).mockResolvedValue(makeInstance());

    const ok = await resetDailyMsgCounters(now);

    expect(ok).toBe(true);
    expect(prisma.whatsAppInstance.update).toHaveBeenCalledWith({
      where: { id: 'id-chip-zero' },
      data: expect.objectContaining({
        campaignDailyLimit: 67,
        warmupDailyLimit: 18,
      }),
    });
  });

  it('ignora contadores antigos do banco quando o reset de ontem foi perdido e usa apenas Redis de ontem', async () => {
    const now = new Date('2026-12-19T13:35:00.000Z');
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
      makeInstance({
        id: 'id-chip-stale',
        name: 'chip-stale',
        campaignDailyLimit: 67,
        warmupDailyLimit: 50,
        campaignDailyMsgCount: 99,
        warmupDailyMsgCount: 88,
        inheritPreviousDayLimits: true,
      }),
    ]);

    vi.mocked(redisConnection.get).mockImplementation(async (key) => {
      const k = String(key);
      if (k === 'chip:daily_reset:last_date_brt') return '2026-12-15';
      if (k === 'chip:campaign:daily:chip-stale:2026-12-18') return '25';
      return null;
    });
    vi.mocked(prisma.whatsAppInstance.update).mockResolvedValue(makeInstance());

    const ok = await resetDailyMsgCounters(now);

    expect(ok).toBe(true);
    expect(prisma.whatsAppInstance.update).toHaveBeenCalledWith({
      where: { id: 'id-chip-stale' },
      data: expect.objectContaining({
        campaignDailyLimit: 25,
        warmupDailyLimit: 50,
      }),
    });
  });
});
