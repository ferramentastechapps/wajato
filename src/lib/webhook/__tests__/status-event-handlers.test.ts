import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  handleConnectionUpdateEvent,
  handleGoReceiptEvent,
  handleMessagesUpdateEvent,
  handleQrTimeoutOrLogoutEvent,
  resolveWebhookInstanceName,
} from '../status-event-handlers';
import { prisma } from '@/lib/prisma';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
    messageLog: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    warmupLog: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    contact: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('@/lib/chip-router', () => ({
  recordChipReadEngagement: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const findFirst = prisma.whatsAppInstance.findFirst as unknown as Mock;
const findUnique = prisma.whatsAppInstance.findUnique as unknown as Mock;
const upsert = prisma.whatsAppInstance.upsert as unknown as Mock;
const update = prisma.whatsAppInstance.update as unknown as Mock;
const msgLogFindFirst = prisma.messageLog.findFirst as unknown as Mock;
const msgLogUpdate = prisma.messageLog.update as unknown as Mock;

beforeEach(() => {
  vi.clearAllMocks();
  findFirst.mockResolvedValue(null);
  findUnique.mockResolvedValue(null);
  upsert.mockResolvedValue({});
  update.mockResolvedValue({});
  msgLogFindFirst.mockResolvedValue(null);
  msgLogUpdate.mockResolvedValue({});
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
    findUnique.mockResolvedValueOnce({ status: 'CONNECTED' });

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

  it('handleConnectionUpdateEvent mantém DISCONNECTED quando chip já está desconectado (evita loop de alertas)', async () => {
    findUnique.mockResolvedValueOnce({ status: 'DISCONNECTED' });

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
          status: 'DISCONNECTED',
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

  it('handleGoReceiptEvent registra deliveredAt e readAt para hookMessageId mantendo status PENDING', async () => {
    msgLogFindFirst.mockResolvedValue({
      id: 'log-hook-1',
      status: 'PENDING',
      hookStatus: 'SENT',
      messageId: null,
      hookMessageId: 'HOOK_MSG_123',
      deliveredAt: null,
      readAt: null,
    });

    await handleGoReceiptEvent(
      { event: 'Receipt', instanceName: 'caio', state: 'Read' },
      { MessageIDs: ['HOOK_MSG_123'] }
    );

    expect(msgLogFindFirst).toHaveBeenCalledWith({
      where: {
        OR: [{ messageId: 'HOOK_MSG_123' }, { hookMessageId: 'HOOK_MSG_123' }],
      },
    });
    expect(msgLogUpdate).toHaveBeenCalledWith({
      where: { id: 'log-hook-1' },
      data: {
        readAt: expect.any(Date),
        deliveredAt: expect.any(Date),
      },
    });
    const updateArg = msgLogUpdate.mock.calls[0][0].data;
    expect(updateArg.status).toBeUndefined();
  });

  it('handleMessagesUpdateEvent registra deliveredAt para hookMessageId sem sair de PENDING', async () => {
    msgLogFindFirst.mockResolvedValue({
      id: 'log-hook-2',
      status: 'PENDING',
      hookStatus: 'SENT',
      messageId: null,
      hookMessageId: 'HOOK_MSG_456',
      deliveredAt: null,
      readAt: null,
    });

    await handleMessagesUpdateEvent(
      { event: 'MESSAGES_UPDATE', instanceName: 'caio' },
      {
        status: 'DELIVERY_ACK',
        key: { remoteJid: '5511999998888@s.whatsapp.net', id: 'HOOK_MSG_456' },
      }
    );

    expect(msgLogUpdate).toHaveBeenCalledWith({
      where: { id: 'log-hook-2' },
      data: {
        deliveredAt: expect.any(Date),
      },
    });
  });

  it('handleGoReceiptEvent avança status normalmente quando corresponde ao messageId principal', async () => {
    msgLogFindFirst.mockResolvedValue({
      id: 'log-main-1',
      status: 'SENT',
      hookStatus: 'REPLIED',
      messageId: 'MAIN_MSG_789',
      hookMessageId: 'HOOK_MSG_123',
      deliveredAt: null,
      readAt: null,
    });

    await handleGoReceiptEvent(
      { event: 'Receipt', instanceName: 'caio', state: 'Delivered' },
      { MessageIDs: ['MAIN_MSG_789'] }
    );

    expect(msgLogUpdate).toHaveBeenCalledWith({
      where: { id: 'log-main-1' },
      data: {
        status: 'DELIVERED',
        deliveredAt: expect.any(Date),
      },
    });
  });
});
