import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { saveChipDisconnectionAnalysis } from '../chip-disconnection-analysis';
import { prisma } from '../prisma';
import { getInstanceDailyCount } from '../warmup-rate-limiter';

vi.mock('../prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findUnique: vi.fn(),
    },
    messageLog: {
      findMany: vi.fn(),
    },
    warmupLog: {
      findMany: vi.fn(),
    },
    warmupPoolLog: {
      findMany: vi.fn(),
    },
    chipDisconnectionAnalysis: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock('../warmup-rate-limiter', () => ({
  getInstanceDailyCount: vi.fn().mockResolvedValue(0),
}));

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const findInstance = prisma.whatsAppInstance.findUnique as unknown as Mock;
const findMsgLogs = prisma.messageLog.findMany as unknown as Mock;
const findWarmupLogs = prisma.warmupLog.findMany as unknown as Mock;
const findPoolLogs = prisma.warmupPoolLog.findMany as unknown as Mock;
const findRecentAnalysis = prisma.chipDisconnectionAnalysis
  .findFirst as unknown as Mock;
const createAnalysis = prisma.chipDisconnectionAnalysis
  .create as unknown as Mock;
const getDailyMock = getInstanceDailyCount as unknown as Mock;

beforeEach(() => {
  vi.clearAllMocks();
  findRecentAnalysis.mockResolvedValue(null);
  findInstance.mockResolvedValue({
    name: 'beatriz',
    proxy: 'http://proxy:1000',
    warmupStage: 'EXPANSION',
    allowCampaigns: true,
    healthScore: 88,
    unrepliedMsgCount: 2,
    maxUnrepliedLimit: 20,
    dailyLimitToday: 180,
    dailyMsgCount: 15,
  });
  findMsgLogs.mockResolvedValue([]);
  findWarmupLogs.mockResolvedValue([]);
  findPoolLogs.mockResolvedValue([]);
  getDailyMock.mockResolvedValue(0);
  createAnalysis.mockResolvedValue({ id: 'an-1' });
});

describe('saveChipDisconnectionAnalysis', () => {
  it('ignora duplicata quando já existe análise registrada nos últimos 5 minutos', async () => {
    findRecentAnalysis.mockResolvedValueOnce({ id: 'recent-1' });

    await saveChipDisconnectionAnalysis('beatriz');

    expect(findInstance).not.toHaveBeenCalled();
    expect(createAnalysis).not.toHaveBeenCalled();
  });

  it('considera logs de campanha, aquecimento, pool e contador diário ao registrar queda', async () => {
    const now = new Date();
    const tenMinAgo = new Date(now.getTime() - 10 * 60 * 1000);
    const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);

    findMsgLogs.mockResolvedValueOnce([
      {
        instanceName: 'beatriz',
        sentAt: tenMinAgo,
        hookInstanceName: null,
        hookSentAt: null,
      },
    ]);
    findWarmupLogs.mockResolvedValueOnce([{ createdAt: fiveMinAgo }]);
    findPoolLogs.mockResolvedValueOnce([{ createdAt: now }]);
    getDailyMock.mockResolvedValueOnce(42);

    await saveChipDisconnectionAnalysis('beatriz');

    expect(createAnalysis).toHaveBeenCalledWith({
      data: expect.objectContaining({
        instanceName: 'beatriz',
        messagesSentToday: 42,
        messagesSentWeek: 42,
        dailyLimit: 180,
        healthScore: 88,
        averageSendIntervalSeconds: 300,
      }),
    });
  });
});
