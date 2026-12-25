import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  findLatestDisconnectionByInstances,
  listChipDisconnectionAnalyses,
} from '../disconnection-analysis-repository';
import { prisma } from '@/lib/prisma';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findMany: vi.fn(),
    },
    chipDisconnectionAnalysis: {
      findMany: vi.fn(),
    },
  },
}));

const findInstances = prisma.whatsAppInstance.findMany as unknown as Mock;
const findAnalyses = prisma.chipDisconnectionAnalysis
  .findMany as unknown as Mock;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('disconnection-analysis-repository', () => {
  it('colapsa duplicatas em rajada e calcula resumo de volume antes das quedas', async () => {
    const t1 = new Date('2026-12-25T18:39:49.589Z');
    const t1Dup = new Date('2026-12-25T18:39:49.586Z');
    const t2 = new Date('2026-12-25T12:10:00.000Z');

    findAnalyses
      .mockResolvedValueOnce([
        {
          id: 'a1',
          instanceName: 'beatriz',
          disconnectedAt: t1,
          messagesSentToday: 35,
          messagesSentWeek: 160,
          proxy: null,
          averageSendIntervalSeconds: 120,
          healthScore: 100,
          dailyLimit: 201,
          analysis: 'Queda 1',
          recommendations: ['Rec 1'],
        },
        {
          id: 'a1-dup',
          instanceName: 'beatriz',
          disconnectedAt: t1Dup,
          messagesSentToday: 35,
          messagesSentWeek: 160,
          proxy: null,
          averageSendIntervalSeconds: 120,
          healthScore: 100,
          dailyLimit: 201,
          analysis: 'Queda 1 dup',
          recommendations: ['Rec 1'],
        },
        {
          id: 'a2',
          instanceName: 'diogo',
          disconnectedAt: t2,
          messagesSentToday: 65,
          messagesSentWeek: 210,
          proxy: 'http://p',
          averageSendIntervalSeconds: 80,
          healthScore: 92,
          dailyLimit: 180,
          analysis: 'Queda 2',
          recommendations: ['Rec 2'],
        },
      ])
      .mockResolvedValueOnce([
        { instanceName: 'beatriz' },
        { instanceName: 'diogo' },
      ]);

    findInstances.mockResolvedValueOnce([
      {
        name: 'beatriz',
        profileName: 'Beatriz',
        status: 'DISCONNECTED',
        dailyLimitToday: 201,
        campaignDailyLimit: 50,
      },
    ]);

    const res = await listChipDisconnectionAnalyses({ limit: 50 });

    expect(res.analyses).toHaveLength(2);
    expect(res.analyses[0].profileName).toBe('Beatriz');
    expect(res.summary).toEqual({
      totalEvents: 2,
      distinctChips: 2,
      avgMessagesTodayAtDrop: 50,
      minMessagesTodayAtDrop: 35,
      maxMessagesTodayAtDrop: 65,
    });
  });

  it('agrupa última queda e contagem real por chip em findLatestDisconnectionByInstances', async () => {
    findAnalyses.mockResolvedValueOnce([
      {
        id: 'a1',
        instanceName: 'beatriz',
        disconnectedAt: new Date('2026-12-25T18:39:49.589Z'),
        messagesSentToday: 35,
        messagesSentWeek: 160,
        proxy: null,
        averageSendIntervalSeconds: 120,
        healthScore: 100,
        dailyLimit: 201,
        analysis: 'Mais recente',
        recommendations: ['Rec 1'],
      },
      {
        id: 'a1-dup',
        instanceName: 'beatriz',
        disconnectedAt: new Date('2026-12-25T18:39:40.000Z'),
        messagesSentToday: 35,
        messagesSentWeek: 160,
        proxy: null,
        averageSendIntervalSeconds: 120,
        healthScore: 100,
        dailyLimit: 201,
        analysis: 'Duplicada',
        recommendations: ['Rec 1'],
      },
      {
        id: 'a0',
        instanceName: 'beatriz',
        disconnectedAt: new Date('2026-12-24T10:00:00.000Z'),
        messagesSentToday: 48,
        messagesSentWeek: 110,
        proxy: null,
        averageSendIntervalSeconds: 90,
        healthScore: 95,
        dailyLimit: 195,
        analysis: 'Anterior',
        recommendations: [],
      },
    ]);

    const map = await findLatestDisconnectionByInstances(['beatriz']);

    expect(map.beatriz).toEqual(
      expect.objectContaining({
        messagesSentToday: 35,
        dailyLimit: 201,
        totalDisconnections: 2,
        analysis: 'Mais recente',
      })
    );
  });
});
