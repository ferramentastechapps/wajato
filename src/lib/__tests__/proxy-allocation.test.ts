import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  instanceFindMany: vi.fn(),
  proxyFindMany: vi.fn(),
  proxyUpdateMany: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findMany: mocks.instanceFindMany,
    },
    proxy: {
      findMany: mocks.proxyFindMany,
      updateMany: mocks.proxyUpdateMany,
    },
  },
}));

import {
  allocateUniqueFreeProxy,
  findProxyConflict,
  getProxyIdentityKey,
  normalizeProxyUrl,
  syncProxyInUseFlags,
} from '../proxy-allocation';

describe('proxy-allocation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.proxyUpdateMany.mockResolvedValue({ count: 1 });
  });

  it('normaliza formato host:port:user:pass e remove barra final', () => {
    expect(normalizeProxyUrl('sv2.allanproxys.com:10001:user1:pass1')).toBe(
      'http://user1:pass1@sv2.allanproxys.com:10001'
    );
    expect(normalizeProxyUrl('http://user1:pass1@SV2.Example.COM:10001/')).toBe(
      'http://user1:pass1@sv2.example.com:10001'
    );
  });

  it('gera chave de identidade host:port independente de protocolo e credenciais', () => {
    expect(getProxyIdentityKey('http://u1:p1@sv3.proxy.com:10005/')).toBe(
      'sv3.proxy.com:10005'
    );
    expect(getProxyIdentityKey('socks5://u2:p2@SV3.PROXY.COM:10005')).toBe(
      'sv3.proxy.com:10005'
    );
  });

  it('detecta conflito quando outra instância usa o mesmo host:port', async () => {
    mocks.instanceFindMany.mockResolvedValueOnce([
      { name: 'caio', proxy: 'http://u:p@sv3.allanproxys.com:10005' },
    ]);

    const conflict = await findProxyConflict(
      'socks5://other:pass@sv3.allanproxys.com:10005'
    );

    expect(conflict).toEqual({
      instanceName: 'caio',
      proxy: 'http://u:p@sv3.allanproxys.com:10005',
    });
  });

  it('sincroniza flags inUse limpando proxies órfãos e marcando proxies realmente usados', async () => {
    mocks.instanceFindMany.mockResolvedValueOnce([
      { proxy: 'http://u:p@sv3.allanproxys.com:10005' },
    ]);
    mocks.proxyFindMany.mockResolvedValueOnce([
      {
        id: 'p1',
        url: 'http://u:p@sv3.allanproxys.com:10005',
        inUse: false,
      },
      {
        id: 'p2',
        url: 'http://u:p@sv2.allanproxys.com:10011',
        inUse: true,
      },
    ]);

    await syncProxyInUseFlags();

    expect(mocks.proxyUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ['p1'] } },
      data: { inUse: true },
    });
    expect(mocks.proxyUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ['p2'] } },
      data: { inUse: false },
    });
  });

  it('nunca aloca proxy já usado por WhatsAppInstance mesmo se proxy.inUse estiver desatualizado', async () => {
    mocks.instanceFindMany.mockResolvedValueOnce([
      { proxy: 'http://u:p@sv3.allanproxys.com:10001' },
    ]);
    mocks.proxyFindMany.mockResolvedValueOnce([
      {
        id: 'p1',
        url: 'http://u:p@sv3.allanproxys.com:10001',
        country: 'BR',
        city: 'SP',
      },
      {
        id: 'p2',
        url: 'http://u:p@sv3.allanproxys.com:10002',
        country: 'BR',
        city: 'SP',
      },
    ]);

    const allocated = await allocateUniqueFreeProxy();

    expect(allocated?.id).toBe('p2');
    expect(allocated?.url).toBe('http://u:p@sv3.allanproxys.com:10002');
  });

  it('respeita excludeKeys para não repetir proxies dentro de um mesmo lote', async () => {
    mocks.instanceFindMany.mockResolvedValueOnce([]);
    mocks.proxyFindMany.mockResolvedValueOnce([
      {
        id: 'p1',
        url: 'http://u:p@sv3.allanproxys.com:10001',
        country: 'BR',
        city: 'SP',
      },
      {
        id: 'p2',
        url: 'http://u:p@sv3.allanproxys.com:10002',
        country: 'BR',
        city: 'SP',
      },
    ]);

    const allocated = await allocateUniqueFreeProxy({
      excludeKeys: new Set(['sv3.allanproxys.com:10001']),
    });

    expect(allocated?.id).toBe('p2');
  });
});
