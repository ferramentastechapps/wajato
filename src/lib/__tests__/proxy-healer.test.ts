import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  instanceFindMany: vi.fn(),
  instanceUpdate: vi.fn(),
  proxyFindMany: vi.fn(),
  proxyUpdate: vi.fn(),
  proxyUpdateMany: vi.fn(),
  setInstanceProxy: vi.fn(),
  sendSystemAlert: vi.fn(),
  getProxyLocation: vi.fn(),
  httpRequest: vi.fn(),
  redisGet: vi.fn(),
  redisSet: vi.fn(),
}));

vi.mock('http', () => ({
  default: {
    request: mocks.httpRequest,
  },
}));

vi.mock('@/lib/redis', () => ({
  redisConnection: {
    get: mocks.redisGet,
    set: mocks.redisSet,
  },
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findMany: mocks.instanceFindMany,
      update: mocks.instanceUpdate,
    },
    proxy: {
      findMany: mocks.proxyFindMany,
      update: mocks.proxyUpdate,
      updateMany: mocks.proxyUpdateMany,
    },
  },
}));

vi.mock('@/lib/evolution', () => ({
  evolutionApi: {
    setInstanceProxy: mocks.setInstanceProxy,
  },
}));

vi.mock('@/lib/system-alert', () => ({
  sendSystemAlert: mocks.sendSystemAlert,
}));

vi.mock('@/lib/proxy-geolocation', () => ({
  getProxyLocation: mocks.getProxyLocation,
}));

import { clearLocalProxyCooldowns, runProxySelfHealer } from '../proxy-healer';

describe('runProxySelfHealer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearLocalProxyCooldowns();
    mocks.redisGet.mockResolvedValue(null);
    mocks.redisSet.mockResolvedValue('OK');
    mocks.instanceUpdate.mockResolvedValue({});
    mocks.proxyUpdate.mockResolvedValue({});
    mocks.proxyUpdateMany.mockResolvedValue({ count: 1 });
    mocks.setInstanceProxy.mockResolvedValue(undefined);
    mocks.sendSystemAlert.mockResolvedValue(true);
    mocks.getProxyLocation.mockResolvedValue({
      country: 'Brazil',
      city: 'São Paulo',
    });

    mocks.httpRequest.mockImplementation((opts: { port: number }) => {
      const handlers: Record<string, (...args: unknown[]) => void> = {};
      return {
        on(event: string, cb: (...args: unknown[]) => void) {
          handlers[event] = cb;
          return this;
        },
        end() {
          const alive = opts.port >= 10010;
          if (alive) {
            handlers.connect?.({ statusCode: 200 }, { destroy: vi.fn() });
          } else {
            handlers.error?.(new Error('offline'));
          }
        },
        destroy: vi.fn(),
      };
    });
  });

  it('rotaciona dois chips com proxy offline para proxies distintos sem repetir', async () => {
    const instancesState = [
      { name: 'chip-a', proxy: 'http://u:p@sv3.proxy.com:10001' },
      { name: 'chip-b', proxy: 'http://u:p@sv3.proxy.com:10002' },
    ];

    mocks.instanceFindMany.mockImplementation(async () =>
      instancesState.map((i) => ({ ...i }))
    );
    mocks.instanceUpdate.mockImplementation(
      async ({
        where,
        data,
      }: {
        where: { name: string };
        data: { proxy: string };
      }) => {
        const target = instancesState.find((i) => i.name === where.name);
        if (target) target.proxy = data.proxy;
        return target;
      }
    );

    mocks.proxyFindMany.mockResolvedValue([
      {
        id: 'p1',
        url: 'http://u:p@sv3.proxy.com:10001',
        inUse: false,
        isActive: true,
        country: 'BR',
        city: 'SP',
      },
      {
        id: 'p2',
        url: 'http://u:p@sv3.proxy.com:10002',
        inUse: false,
        isActive: true,
        country: 'BR',
        city: 'SP',
      },
      {
        id: 'p3',
        url: 'http://u:p@sv3.proxy.com:10010',
        inUse: false,
        isActive: true,
        country: 'BR',
        city: 'SP',
      },
      {
        id: 'p4',
        url: 'http://u:p@sv3.proxy.com:10011',
        inUse: false,
        isActive: true,
        country: 'BR',
        city: 'SP',
      },
    ]);

    await runProxySelfHealer();

    expect(instancesState[0].proxy).toBe('http://u:p@sv3.proxy.com:10010');
    expect(instancesState[1].proxy).toBe('http://u:p@sv3.proxy.com:10011');
    expect(mocks.setInstanceProxy).toHaveBeenCalledWith(
      'chip-a',
      'http://u:p@sv3.proxy.com:10010'
    );
    expect(mocks.setInstanceProxy).toHaveBeenCalledWith(
      'chip-b',
      'http://u:p@sv3.proxy.com:10011'
    );
  });

  it('pula proxy que falhou em uma das verificações de estabilidade e escolhe proxy estável', async () => {
    const instancesState = [
      { name: 'chip-a', proxy: 'http://u:p@sv3.proxy.com:10001' },
    ];
    const callCountByPort = new Map<number, number>();

    mocks.httpRequest.mockImplementation((opts: { port: number }) => {
      const count = (callCountByPort.get(opts.port) ?? 0) + 1;
      callCountByPort.set(opts.port, count);
      const handlers: Record<string, (...args: unknown[]) => void> = {};
      return {
        on(event: string, cb: (...args: unknown[]) => void) {
          handlers[event] = cb;
          return this;
        },
        end() {
          // 10001 offline; 10010 oscila (200 na 1a, 502 na 2a); 10011 estável
          const ok =
            opts.port === 10011 || (opts.port === 10010 && count === 1);
          if (ok) {
            handlers.connect?.({ statusCode: 200 }, { destroy: vi.fn() });
          } else {
            handlers.error?.(new Error('offline'));
          }
        },
        destroy: vi.fn(),
      };
    });

    mocks.instanceFindMany.mockImplementation(async () =>
      instancesState.map((i) => ({ ...i }))
    );
    mocks.instanceUpdate.mockImplementation(
      async ({
        where,
        data,
      }: {
        where: { name: string };
        data: { proxy: string };
      }) => {
        const target = instancesState.find((i) => i.name === where.name);
        if (target) target.proxy = data.proxy;
        return target;
      }
    );

    mocks.proxyFindMany.mockResolvedValue([
      {
        id: 'p1',
        url: 'http://u:p@sv3.proxy.com:10001',
        inUse: false,
        isActive: true,
        country: 'BR',
        city: 'SP',
      },
      {
        id: 'p2',
        url: 'http://u:p@sv3.proxy.com:10010',
        inUse: false,
        isActive: true,
        country: 'BR',
        city: 'SP',
      },
      {
        id: 'p3',
        url: 'http://u:p@sv3.proxy.com:10011',
        inUse: false,
        isActive: true,
        country: 'BR',
        city: 'SP',
      },
    ]);

    await runProxySelfHealer();

    expect(instancesState[0].proxy).toBe('http://u:p@sv3.proxy.com:10011');
    expect(mocks.redisSet).toHaveBeenCalled();
  });
});
