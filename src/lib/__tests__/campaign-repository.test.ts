import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';
import {
  listCampaignsWithStats,
  prepareCampaignLogsForStart,
} from '@/lib/repositories/campaign-repository';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    campaign: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    contact: {
      findMany: vi.fn(),
    },
    messageLog: {
      groupBy: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

describe('listCampaignsWithStats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('separa pending da fila de awaitingReply (ganchos enviados) e inclui falhas', async () => {
    vi.mocked(prisma.campaign.findMany).mockResolvedValue([
      {
        id: 'camp-1',
        name: 'Achado Oficial 14',
        status: 'SENDING',
        template: {
          id: 'tpl-1',
          name: 'Extrair',
          imageUrl: null,
          enableHook: true,
          hookMode: 'ON_REPLY',
        },
        _count: { logs: 882 },
      },
    ] as never);

    vi.mocked(prisma.messageLog.groupBy).mockResolvedValue([
      { status: 'READ', _count: { id: 48 } },
      { status: 'DELIVERED', _count: { id: 17 } },
      { status: 'SENT', _count: { id: 23 } },
      { status: 'PENDING', _count: { id: 763 } },
      { status: 'FAILED', _count: { id: 31 } },
    ] as never);

    vi.mocked(prisma.messageLog.findMany).mockResolvedValue(
      Array.from({ length: 763 }, () => ({
        deliveredAt: new Date(),
        readAt: null,
      })) as never
    );

    const [item] = await listCampaignsWithStats();
    expect(item.stats).toEqual({
      total: 882,
      sent: 851,
      delivered: 780,
      read: 48,
      failed: 31,
      pending: 0,
      awaitingReply: 763,
    });
  });
});

describe('prepareCampaignLogsForStart', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('nunca reenfileira logs FAILED ao pausar e reativar e bloqueia novos logs de contatos com falha anterior', async () => {
    vi.mocked(prisma.contact.findMany).mockResolvedValue([
      { id: 'c-optout' },
    ] as never);
    // Simula que c-prev-failed já falhou em outra campanha
    vi.mocked(prisma.messageLog.findMany).mockResolvedValue([
      { contactId: 'c-prev-failed' },
    ] as never);
    vi.mocked(prisma.messageLog.findFirst)
      .mockResolvedValueOnce({
        id: 'log-optout',
        status: 'FAILED',
        hookStatus: null,
        error: 'Contato em opt-out',
      } as never)
      .mockResolvedValueOnce({
        id: 'log-hook-sent',
        status: 'PENDING',
        hookStatus: 'SENT',
        error: null,
      } as never)
      .mockResolvedValueOnce({
        id: 'log-failed-any',
        status: 'FAILED',
        hookStatus: null,
        error: 'Timeout temporário',
      } as never)
      .mockResolvedValueOnce(null as never)
      .mockResolvedValueOnce(null as never);

    vi.mocked(prisma.campaign.findUnique).mockResolvedValue({
      template: { enableHook: true, hookMode: 'ON_REPLY' },
    } as never);

    await prepareCampaignLogsForStart('camp-1', [
      { id: 'c-optout' },
      { id: 'c-hook-sent' },
      { id: 'c-failed-any' },
      { id: 'c-prev-failed' },
    ]);

    expect(prisma.messageLog.update).not.toHaveBeenCalled();
    expect(prisma.messageLog.create).toHaveBeenCalledTimes(1);
    expect(prisma.messageLog.create).toHaveBeenCalledWith({
      data: {
        campaignId: 'camp-1',
        contactId: 'c-prev-failed',
        status: 'FAILED',
        error: 'Número bloqueado: opt-out ou falha de envio anterior',
      },
    });
  });
});
