import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkCampaignDegradation } from '../message-worker-status';
import { prisma } from '../../lib/prisma';
import { sendSystemAlert } from '../../lib/system-alert';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    messageLog: {
      findMany: vi.fn(),
    },
    campaign: {
      findUnique: vi.fn().mockResolvedValue({ name: 'Campanha Teste' }),
      update: vi.fn().mockResolvedValue({}),
    },
  },
}));

vi.mock('../../lib/queue', () => ({
  queueMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../../lib/system-alert', () => ({
  sendSystemAlert: vi.fn().mockResolvedValue(undefined),
}));

describe('checkCampaignDegradation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('não conta erros de "Duplicata prevenida" como falha técnica no circuit breaker', async () => {
    vi.mocked(prisma.messageLog.findMany).mockResolvedValue([
      ...Array.from({ length: 12 }, () => ({
        status: 'FAILED',
        error:
          'Duplicata prevenida: contato já recebeu template "Extrair contatos de achadinhos"',
      })),
      ...Array.from({ length: 9 }, () => ({
        status: 'SENT',
        error: null,
      })),
      {
        status: 'FAILED',
        error: 'Timeout ao enviar mensagem',
      },
    ] as never);

    await checkCampaignDegradation('camp-1');

    expect(prisma.campaign.update).not.toHaveBeenCalled();
    expect(sendSystemAlert).not.toHaveBeenCalled();
  });

  it('pausa campanha quando falhas técnicas reais ultrapassam 35%', async () => {
    vi.mocked(prisma.messageLog.findMany).mockResolvedValue([
      ...Array.from({ length: 6 }, () => ({
        status: 'SENT',
        error: null,
      })),
      ...Array.from({ length: 4 }, () => ({
        status: 'FAILED',
        error: 'Erro interno na Evolution API',
      })),
    ] as never);

    await checkCampaignDegradation('camp-1');

    expect(prisma.campaign.update).toHaveBeenCalledWith({
      where: { id: 'camp-1' },
      data: { status: 'PAUSED' },
    });
    expect(sendSystemAlert).toHaveBeenCalled();
  });
});
