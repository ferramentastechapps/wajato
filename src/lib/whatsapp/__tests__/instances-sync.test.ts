import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WhatsAppInstance } from '@prisma/client';

const mocks = vi.hoisted(() => ({
  fetchUserAvatar: vi.fn(),
  updateInstance: vi.fn(),
}));

vi.mock('@/lib/evolution', () => ({
  evolutionApi: {
    fetchUserAvatar: mocks.fetchUserAvatar,
  },
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: mocks.updateInstance,
    },
    warmupCampaign: { findMany: vi.fn().mockResolvedValue([]) },
    warmupPool: { findMany: vi.fn().mockResolvedValue([]) },
    warmupLog: { findFirst: vi.fn().mockResolvedValue(null) },
  },
}));

vi.mock('@/lib/warmup-rate-limiter', () => ({
  getChipLastUsedAt: vi.fn().mockResolvedValue(0),
  getInstanceDailyCount: vi.fn().mockResolvedValue(0),
  getInstanceHourlyCount: vi.fn().mockResolvedValue(0),
}));

import {
  invalidateInstanceAvatarCache,
  syncAndEnrichInstance,
} from '../instances-sync';

function makeDbInstance(
  overrides: Partial<WhatsAppInstance> = {}
): WhatsAppInstance {
  return {
    id: 'inst-1',
    name: 'alanjota',
    status: 'CONNECTED',
    phone: '5516982099178',
    qrCode: null,
    profileName: 'alanjota',
    profilePicUrl: null,
    proxy: null,
    dailyMsgCount: 0,
    maxDailyLimit: 200,
    dailyLimitToday: 200,
    warmupStage: 'FOUNDATION',
    healthScore: 100,
    unrepliedMsgCount: 0,
    maxUnrepliedLimit: 20,
    unrepliedBlockEnabled: true,
    allowCampaigns: false,
    isOfficial: false,
    autoWarmup: false,
    companyId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as WhatsAppInstance;
}

describe('syncAndEnrichInstance avatar sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateInstanceAvatarCache();
  });

  it('busca e persiste profilePicUrl quando instância conectada não tem foto', async () => {
    mocks.fetchUserAvatar.mockResolvedValueOnce(
      'https://pps.whatsapp.net/alanjota.jpg'
    );

    const result = await syncAndEnrichInstance(makeDbInstance(), [
      {
        name: 'alanjota',
        connectionStatus: 'open',
        ownerJid: '5516982099178:13@s.whatsapp.net',
        profileName: 'alanjota',
        profilePicUrl: null,
      },
    ]);

    expect(result.profilePicUrl).toBe('https://pps.whatsapp.net/alanjota.jpg');
    expect(mocks.fetchUserAvatar).toHaveBeenCalledWith(
      'alanjota',
      '5516982099178'
    );
    expect(mocks.updateInstance).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'inst-1' },
        data: expect.objectContaining({
          profilePicUrl: 'https://pps.whatsapp.net/alanjota.jpg',
        }),
      })
    );
  });

  it('preserva profilePicUrl do banco quando API /instance/all retorna null e usa cache TTL', async () => {
    mocks.fetchUserAvatar.mockResolvedValueOnce(
      'https://pps.whatsapp.net/amanda.jpg'
    );

    const dbInst = makeDbInstance({
      id: 'inst-2',
      name: 'amanda',
      phone: '5516982099095',
      profileName: 'amanda',
      profilePicUrl: 'https://pps.whatsapp.net/amanda.jpg',
    });

    const apiPayload = [
      {
        name: 'amanda',
        connectionStatus: 'open',
        ownerJid: '5516982099095:11@s.whatsapp.net',
        profileName: 'amanda',
        profilePicUrl: null,
      },
    ];

    const first = await syncAndEnrichInstance(dbInst, apiPayload);
    const second = await syncAndEnrichInstance(dbInst, apiPayload);

    expect(first.profilePicUrl).toBe('https://pps.whatsapp.net/amanda.jpg');
    expect(second.profilePicUrl).toBe('https://pps.whatsapp.net/amanda.jpg');
    expect(mocks.fetchUserAvatar).toHaveBeenCalledTimes(1);
    expect(mocks.updateInstance).not.toHaveBeenCalled();
  });

  it('não tenta buscar avatar quando instância está desconectada', async () => {
    const dbInst = makeDbInstance({
      status: 'DISCONNECTED',
      profilePicUrl: null,
    });

    const result = await syncAndEnrichInstance(dbInst, [
      {
        name: 'alanjota',
        connectionStatus: 'close',
        ownerJid: null,
        profileName: 'alanjota',
        profilePicUrl: null,
      },
    ]);

    expect(result.profilePicUrl).toBeNull();
    expect(mocks.fetchUserAvatar).not.toHaveBeenCalled();
  });
});
