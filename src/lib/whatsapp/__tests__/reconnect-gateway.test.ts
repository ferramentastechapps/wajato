import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';

const execFileMock = vi.fn();

vi.mock('node:child_process', () => ({
  execFile: (
    file: string,
    args: string[],
    opts: unknown,
    cb: (err: Error | null, stdout: string, stderr: string) => void
  ) => execFileMock(file, args, opts, cb),
}));

vi.mock('@/lib/evolution', () => ({
  evolutionApi: {
    fetchInstances: vi.fn(),
  },
}));

vi.mock('@/lib/evolution/client', () => ({
  evolutionClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  getInstanceToken: (name: string) => `wajato_token_${name}`,
}));

vi.mock('@/lib/repositories/whatsapp-repository', () => ({
  syncGatewayConnectionState: vi.fn().mockResolvedValue({ count: 1 }),
}));

import { evolutionApi } from '@/lib/evolution';
import { evolutionClient } from '@/lib/evolution/client';
import { syncGatewayConnectionState } from '@/lib/repositories/whatsapp-repository';
import { reconnectAllGatewayChips } from '../reconnect-gateway';

const mockFetchInstances = evolutionApi.fetchInstances as unknown as Mock;
const mockGet = evolutionClient.get as unknown as Mock;
const mockPost = evolutionClient.post as unknown as Mock;
const mockSyncDb = syncGatewayConnectionState as unknown as Mock;

beforeEach(() => {
  vi.clearAllMocks();
  execFileMock.mockImplementation(
    (
      _file: string,
      _args: string[],
      _opts: unknown,
      cb: (err: Error | null, stdout: string, stderr: string) => void
    ) => cb(null, 'wajato-evolution\n', '')
  );
  mockGet.mockResolvedValue({ status: 200 });
  mockPost.mockResolvedValue({ status: 200, data: { message: 'success' } });
});

describe('reconnectAllGatewayChips', () => {
  it('reinicia o container, reconecta instâncias offline e sincroniza o banco', async () => {
    mockFetchInstances
      .mockResolvedValueOnce([
        {
          name: 'carolina',
          connectionStatus: 'close',
          token: 'wajato_token_carolina',
          raw: {
            webhook: 'http://host.docker.internal:3000/api/webhook',
            events: 'MESSAGE,CONNECTION',
          },
        },
        {
          name: 'mara',
          connectionStatus: 'open',
          token: 'wajato_token_mara',
        },
      ])
      .mockResolvedValueOnce([
        { name: 'carolina', connectionStatus: 'open' },
        { name: 'mara', connectionStatus: 'open' },
      ]);

    const result = await reconnectAllGatewayChips();

    expect(execFileMock).toHaveBeenCalledWith(
      'docker',
      ['restart', 'wajato-evolution'],
      expect.any(Object),
      expect.any(Function)
    );
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith(
      '/instance/connect',
      {
        webhookUrl: 'http://host.docker.internal:3000/api/webhook',
        subscribe: ['MESSAGE', 'CONNECTION'],
      },
      expect.objectContaining({
        headers: { apikey: 'wajato_token_carolina' },
      })
    );
    expect(mockSyncDb).toHaveBeenCalledWith('carolina', true);
    expect(mockSyncDb).toHaveBeenCalledWith('mara', true);
    expect(result).toMatchObject({
      total: 2,
      connectedCount: 2,
      disconnectedCount: 0,
      gatewayRestarted: true,
    });
  });

  it('continua tentando /instance/connect mesmo se docker restart falhar', async () => {
    execFileMock.mockImplementation(
      (
        _file: string,
        _args: string[],
        _opts: unknown,
        cb: (err: Error | null, stdout: string, stderr: string) => void
      ) => cb(new Error('docker not found'), '', '')
    );
    mockFetchInstances
      .mockResolvedValueOnce([{ name: 'diogo', connectionStatus: 'close' }])
      .mockResolvedValueOnce([{ name: 'diogo', connectionStatus: 'close' }]);

    const result = await reconnectAllGatewayChips();

    expect(result.gatewayRestarted).toBe(false);
    expect(result.restartWarning).toContain('docker not found');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockSyncDb).toHaveBeenCalledWith('diogo', false);
  });
});
