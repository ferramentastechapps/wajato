import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { syncWhatsAppInstancesWithEvolution } from '../scheduler-healers';
import { prisma } from '@/lib/prisma';
import { evolutionApi } from '@/lib/evolution';
import { sendSystemAlert } from '@/lib/system-alert';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock('@/lib/evolution', () => ({
  evolutionApi: {
    fetchInstances: vi.fn(),
    getConnectionState: vi.fn(),
  },
}));

vi.mock('@/lib/system-alert', () => ({
  sendSystemAlert: vi.fn(),
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const findUnique = prisma.whatsAppInstance.findUnique as unknown as Mock;
const update = prisma.whatsAppInstance.update as unknown as Mock;
const fetchInstances = evolutionApi.fetchInstances as unknown as Mock;
const getConnectionState = evolutionApi.getConnectionState as unknown as Mock;
const alertMock = sendSystemAlert as unknown as Mock;

beforeEach(() => {
  vi.clearAllMocks();
  update.mockResolvedValue({});
  alertMock.mockResolvedValue(undefined);
});

describe('InstanceHealer syncWhatsAppInstancesWithEvolution', () => {
  it('não envia alerta quando o chip reconecta antes do fim da janela de tolerância', async () => {
    fetchInstances.mockResolvedValue([
      { name: 'caio', connectionStatus: 'close' },
    ]);
    findUnique.mockResolvedValue({
      name: 'caio',
      status: 'INITIALIZING',
      healthScore: 100,
    });
    getConnectionState.mockResolvedValue('CONNECTED');

    await syncWhatsAppInstancesWithEvolution(0);

    expect(getConnectionState).toHaveBeenCalledWith('caio');
    expect(alertMock).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({
      where: { name: 'caio' },
      data: { status: 'CONNECTED' },
    });
  });

  it('marca DISCONNECTED e envia alerta quando o chip permanece fora após rechecagem', async () => {
    fetchInstances.mockResolvedValue([
      { name: 'caio', connectionStatus: 'close' },
    ]);
    findUnique.mockResolvedValue({
      name: 'caio',
      status: 'INITIALIZING',
      healthScore: 100,
    });
    getConnectionState.mockResolvedValue('DISCONNECTED');

    await syncWhatsAppInstancesWithEvolution(0);

    expect(getConnectionState).toHaveBeenCalledWith('caio');
    expect(update).toHaveBeenCalledWith({
      where: { name: 'caio' },
      data: { status: 'DISCONNECTED' },
    });
    expect(alertMock).toHaveBeenCalledOnce();
    expect(alertMock.mock.calls[0][0]).toContain('caio');
  });

  it('não alerta novamente quando o chip já está DISCONNECTED no banco', async () => {
    fetchInstances.mockResolvedValue([
      { name: 'allancaua', connectionStatus: 'close' },
    ]);
    findUnique.mockResolvedValue({
      name: 'allancaua',
      status: 'DISCONNECTED',
      healthScore: 100,
    });

    await syncWhatsAppInstancesWithEvolution(0);

    expect(getConnectionState).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(alertMock).not.toHaveBeenCalled();
  });
});
