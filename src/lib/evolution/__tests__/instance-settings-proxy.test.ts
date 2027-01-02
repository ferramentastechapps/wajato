import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  delete: vi.fn(),
  fetchInstances: vi.fn(),
}));

vi.mock('../client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../client')>();
  return {
    ...actual,
    evolutionClient: {
      post: mocks.post,
      delete: mocks.delete,
    },
  };
});

vi.mock('../instance-lifecycle', () => ({
  fetchInstances: mocks.fetchInstances,
}));

import { setInstanceProxy } from '../instance-settings';

describe('setInstanceProxy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.post.mockResolvedValue({ data: {} });
    mocks.delete.mockResolvedValue({ data: {} });
  });

  it('usa endpoint /instance/proxy/{uuid} no Evolution Go quando instância tem UUID', async () => {
    mocks.fetchInstances.mockResolvedValueOnce([
      {
        id: '0d27401f-95f2-4a75-8c04-b865b9c5882a',
        name: 'caio',
        connectionStatus: 'open',
      },
    ]);

    await setInstanceProxy(
      'caio',
      'http://usuario:senha@sv3.allanproxys.com:10005'
    );

    expect(mocks.post).toHaveBeenCalledWith(
      '/instance/proxy/0d27401f-95f2-4a75-8c04-b865b9c5882a',
      {
        host: 'sv3.allanproxys.com',
        port: '10005',
        protocol: 'http',
        username: 'usuario',
        password: 'senha',
      }
    );
  });

  it('remove proxy via DELETE /instance/proxy/{uuid} no Evolution Go quando proxyUrl é null', async () => {
    mocks.fetchInstances.mockResolvedValueOnce([
      {
        id: '0d27401f-95f2-4a75-8c04-b865b9c5882a',
        name: 'caio',
        connectionStatus: 'open',
      },
    ]);

    await setInstanceProxy('caio', null);

    expect(mocks.delete).toHaveBeenCalledWith(
      '/instance/proxy/0d27401f-95f2-4a75-8c04-b865b9c5882a'
    );
  });

  it('faz fallback para /proxy/set/{name} no Evolution Node quando não há UUID', async () => {
    mocks.fetchInstances.mockResolvedValueOnce([
      {
        id: 'caio',
        name: 'caio',
        connectionStatus: 'open',
      },
    ]);

    await setInstanceProxy(
      'caio',
      'http://usuario:senha@sv3.allanproxys.com:10005'
    );

    expect(mocks.post).toHaveBeenCalledWith('/proxy/set/caio', {
      enabled: true,
      host: 'sv3.allanproxys.com',
      port: '10005',
      protocol: 'http',
      username: 'usuario',
      password: 'senha',
    });
  });
});
