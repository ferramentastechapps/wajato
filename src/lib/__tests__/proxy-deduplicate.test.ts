import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  proxyFindMany: vi.fn(),
  proxyDeleteMany: vi.fn(),
  proxyUpdateMany: vi.fn(),
  proxyCount: vi.fn(),
  instanceFindMany: vi.fn(),
  instanceUpdate: vi.fn(),
  setInstanceProxy: vi.fn(),
  testProxyConnection: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    proxy: {
      findMany: mocks.proxyFindMany,
      deleteMany: mocks.proxyDeleteMany,
      updateMany: mocks.proxyUpdateMany,
      count: mocks.proxyCount,
    },
    whatsAppInstance: {
      findMany: mocks.instanceFindMany,
      update: mocks.instanceUpdate,
    },
  },
}));

vi.mock('@/lib/evolution', () => ({
  evolutionApi: {
    setInstanceProxy: mocks.setInstanceProxy,
  },
}));

vi.mock('@/lib/proxy-healer', () => ({
  testProxyConnection: mocks.testProxyConnection,
}));

import { deduplicateProxies } from '../proxy-deduplicate';

describe('deduplicateProxies', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.proxyDeleteMany.mockResolvedValue({ count: 1 });
    mocks.proxyUpdateMany.mockResolvedValue({ count: 1 });
    mocks.instanceUpdate.mockResolvedValue({});
    mocks.setInstanceProxy.mockResolvedValue(undefined);
    mocks.testProxyConnection.mockResolvedValue(true);
    mocks.proxyCount.mockResolvedValue(2);
  });

  it('remove cópia antiga repetida (sv2 vs sv3) e move instância colidindo para proxy livre exclusivo', async () => {
    const tOld = new Date('2027-01-01T10:00:00Z');
    const tNew = new Date('2027-01-02T10:00:00Z');

    mocks.proxyFindMany
      .mockResolvedValueOnce([
        {
          id: 'p-sv3-10002',
          url: 'http://user1:pass1@sv3.allanproxys.com:10002',
          isActive: true,
          inUse: true,
          createdAt: tNew,
        },
        {
          id: 'p-sv3-10024',
          url: 'http://user1:pass1@sv3.allanproxys.com:10024',
          isActive: true,
          inUse: false,
          createdAt: tNew,
        },
        {
          id: 'p-sv2-10002',
          url: 'http://user1:pass1@sv2.allanproxys.com:10002',
          isActive: true,
          inUse: true,
          createdAt: tOld,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'p-sv3-10002',
          url: 'http://user1:pass1@sv3.allanproxys.com:10002',
          inUse: true,
        },
        {
          id: 'p-sv3-10024',
          url: 'http://user1:pass1@sv3.allanproxys.com:10024',
          inUse: false,
        },
      ]);

    mocks.instanceFindMany
      .mockResolvedValueOnce([
        {
          name: 'amanda',
          proxy: 'http://user1:pass1@sv2.allanproxys.com:10002',
        },
        {
          name: 'julia',
          proxy: 'http://user1:pass1@sv3.allanproxys.com:10002',
        },
      ])
      .mockResolvedValueOnce([
        { proxy: 'http://user1:pass1@sv3.allanproxys.com:10024' },
        { proxy: 'http://user1:pass1@sv3.allanproxys.com:10002' },
      ]);

    const result = await deduplicateProxies();

    expect(result.removedProxies).toBe(1);
    expect(mocks.proxyDeleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['p-sv2-10002'] } },
    });
    expect(result.reassignedInstances).toEqual([
      {
        instanceName: 'amanda',
        fromProxy: 'http://user1:pass1@sv2.allanproxys.com:10002',
        toProxy: 'http://user1:pass1@sv3.allanproxys.com:10024',
      },
    ]);
    expect(mocks.setInstanceProxy).toHaveBeenCalledWith(
      'amanda',
      'http://user1:pass1@sv3.allanproxys.com:10024'
    );
  });
});
