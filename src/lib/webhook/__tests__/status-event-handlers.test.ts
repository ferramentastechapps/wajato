import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  handleConnectionUpdateEvent,
  handleQrTimeoutOrLogoutEvent,
  resolveWebhookInstanceName,
} from '../status-event-handlers';
import { prisma } from '@/lib/prisma';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findFirst: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const findFirst = prisma.whatsAppInstance.findFirst as unknown as Mock;
const upsert = prisma.whatsAppInstance.upsert as unknown as Mock;
const update = prisma.whatsAppInstance.update as unknown as Mock;

beforeEach(() => {
  vi.clearAllMocks();
  findFirst.mockResolvedValue(null);
  upsert.mockResolvedValue({});
  update.mockResolvedValue({});
});

describe('webhook status-event-handlers (Evolution Go)', () => {
  it('resolveWebhookInstanceName reconhece payload.instanceName do Evolution Go', async () => {
    const name = await resolveWebhookInstanceName({
      event: 'Connected',
      instanceId: 'fd6bc018-82f5-4e70-af75-d23de5312d38',
      instanceName: 'caio',
    });

    expect(name).toBe('caio');
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('resolveWebhookInstanceName usa fallback por instanceId quando instanceName não vem', async () => {
    findFirst.mockResolvedValue({ name: 'caio' });

    const name = await resolveWebhookInstanceName({
      event: 'Connected',
      instanceId: 'fd6bc018-82f5-4e70-af75-d23de5312d38',
    });

    expect(name).toBe('caio');
    expect(findFirst).toHaveBeenCalledOnce();
  });

  it('handleConnectionUpdateEvent atualiza para CONNECTED quando evento Connected vem com instanceName', async () => {
    const data = {
      jid: '5516982101623:17@s.whatsapp.net',
      pushName: 'Caio',
      status: 'open',
    };

    await handleConnectionUpdateEvent(
      'CONNECTED',
      {
        event: 'Connected',
        instanceId: 'fd6bc018-82f5-4e70-af75-d23de5312d38',
        instanceName: 'caio',
        data,
      },
      data
    );

    expect(upsert).toHaveBeenCalledOnce();
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { name: 'caio' },
        update: expect.objectContaining({
          status: 'CONNECTED',
          qrCode: null,
          phone: '5516982101623',
        }),
      })
    );
  });

  it('handleConnectionUpdateEvent marca Disconnected como INITIALIZING durante tentativa de reconexão', async () => {
    await handleConnectionUpdateEvent(
      'DISCONNECTED',
      {
        event: 'Disconnected',
        instanceId: 'fd6bc018-82f5-4e70-af75-d23de5312d38',
        instanceName: 'caio',
        data: {},
      },
      {}
    );

    expect(upsert).toHaveBeenCalledOnce();
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { name: 'caio' },
        update: expect.objectContaining({
          status: 'INITIALIZING',
        }),
      })
    );
  });

  it('handleQrTimeoutOrLogoutEvent marca DISCONNECTED quando só instanceId é enviado', async () => {
    findFirst.mockResolvedValue({ name: 'caio' });

    await handleQrTimeoutOrLogoutEvent('LOGGEDOUT', {
      event: 'LoggedOut',
      instanceId: 'fd6bc018-82f5-4e70-af75-d23de5312d38',
    });

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { name: 'caio' },
        data: expect.objectContaining({
          status: 'DISCONNECTED',
          qrCode: null,
        }),
      })
    );
  });
});
