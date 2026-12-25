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

const { claimCooldown, clearCooldown } = vi.hoisted(() => ({
  claimCooldown: vi.fn(),
  clearCooldown: vi.fn(),
}));

vi.mock('@/lib/chip-protection-telemetry', () => ({
  recordChipHealthEvent: vi.fn().mockResolvedValue(undefined),
  claimChipDisconnectAlertCooldown: claimCooldown,
  clearChipDisconnectAlertCooldown: clearCooldown,
}));

vi.mock('@/lib/chip-disconnection-analysis', () => ({
  saveChipDisconnectionAnalysis: vi.fn().mockResolvedValue(undefined),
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
  alertMock.mockResolvedValue(true);
  claimCooldown.mockResolvedValue(true);
  clearCooldown.mockResolvedValue(undefined);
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
      companyId: 'emp-1',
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
    expect(alertMock.mock.calls[0][1]).toEqual({ companyId: 'emp-1' });
  });

  it('suprime alerta repetido quando cooldown de desconexão está ativo', async () => {
    claimCooldown.mockResolvedValueOnce(false);
    fetchInstances.mockResolvedValue([
      { name: 'caio', connectionStatus: 'close' },
    ]);
    findUnique.mockResolvedValue({
      name: 'caio',
      status: 'INITIALIZING',
      healthScore: 100,
      companyId: 'emp-1',
    });
    getConnectionState.mockResolvedValue('DISCONNECTED');

    await syncWhatsAppInstancesWithEvolution(0);

    expect(update).toHaveBeenCalledWith({
      where: { name: 'caio' },
      data: { status: 'DISCONNECTED' },
    });
    expect(alertMock).not.toHaveBeenCalled();
  });

  it('libera cooldown quando envio do alerta falha (ex: sem chip oficial conectado)', async () => {
    alertMock.mockResolvedValueOnce(false);
    fetchInstances.mockResolvedValue([
      { name: 'caio', connectionStatus: 'close' },
    ]);
    findUnique.mockResolvedValue({
      name: 'caio',
      status: 'INITIALIZING',
      healthScore: 100,
      companyId: 'emp-1',
    });
    getConnectionState.mockResolvedValue('DISCONNECTED');

    await syncWhatsAppInstancesWithEvolution(0);

    expect(alertMock).toHaveBeenCalledOnce();
    expect(clearCooldown).toHaveBeenCalledWith('caio');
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
