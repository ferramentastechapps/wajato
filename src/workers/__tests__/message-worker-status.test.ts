import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkCampaignDegradation,
  computeBatchAwareNextDelayMs,
  scheduleNextInCampaign,
} from '../message-worker-status';
import { prisma } from '../../lib/prisma';
import { queueMessage } from '../../lib/queue';
import { sendSystemAlert } from '../../lib/system-alert';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    messageLog: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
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

describe('scheduleNextInCampaign', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filtra logs com hookStatus SENT/REPLIED em campanhas ON_REPLY e mantém SENDING enquanto aguardam resposta', async () => {
    vi.mocked(prisma.campaign.findUnique).mockResolvedValue({
      status: 'SENDING',
      template: { enableHook: true, hookMode: 'ON_REPLY' },
    } as never);
    vi.mocked(prisma.messageLog.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.messageLog.count).mockResolvedValue(3);

    await scheduleNextInCampaign('camp-1', 5000);

    expect(prisma.messageLog.findFirst).toHaveBeenCalledWith({
      where: {
        campaignId: 'camp-1',
        status: 'PENDING',
        OR: [
          { hookStatus: null },
          { hookStatus: { notIn: ['SENT', 'REPLIED'] } },
        ],
      },
      orderBy: { updatedAt: 'asc' },
      include: { contact: true },
    });
    expect(queueMessage).not.toHaveBeenCalled();
    expect(prisma.campaign.update).not.toHaveBeenCalled();
  });

  it('conclui campanha apenas quando não resta nenhum log PENDING', async () => {
    vi.mocked(prisma.campaign.findUnique).mockResolvedValue({
      status: 'SENDING',
      template: { enableHook: true, hookMode: 'ON_REPLY' },
    } as never);
    vi.mocked(prisma.messageLog.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.messageLog.count).mockResolvedValue(0);

    await scheduleNextInCampaign('camp-1', 5000);

    expect(prisma.campaign.update).toHaveBeenCalledWith({
      where: { id: 'camp-1' },
      data: { status: 'COMPLETED' },
    });
  });
});

describe('computeBatchAwareNextDelayMs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('não aplica pausa de lote quando dispatchedCount é 0', async () => {
    vi.mocked(prisma.messageLog.count).mockResolvedValue(0);

    const delayMs = await computeBatchAwareNextDelayMs({
      id: 'camp-1',
      delayMin: 120,
      delayMax: 160,
      batchSize: 50,
      batchCooldown: 900,
    });

    expect(delayMs).toBeGreaterThanOrEqual(120_000);
    expect(delayMs).toBeLessThanOrEqual(160_000);
  });

  it('conta ganchos e envios principais para pausa de lote e só pausa nos múltiplos > 0', async () => {
    vi.mocked(prisma.messageLog.count).mockResolvedValueOnce(10);
    const delay10 = await computeBatchAwareNextDelayMs({
      id: 'camp-1',
      delayMin: 120,
      delayMax: 160,
      batchSize: 50,
      batchCooldown: 900,
    });
    expect(delay10).toBeGreaterThanOrEqual(120_000);
    expect(delay10).toBeLessThanOrEqual(160_000);

    vi.mocked(prisma.messageLog.count).mockResolvedValueOnce(50);
    const delay50 = await computeBatchAwareNextDelayMs({
      id: 'camp-1',
      delayMin: 120,
      delayMax: 160,
      batchSize: 50,
      batchCooldown: 900,
    });
    expect(delay50).toBe(900_000);
    expect(prisma.messageLog.count).toHaveBeenCalledWith({
      where: {
        campaignId: 'camp-1',
        OR: [
          { status: { in: ['SENT', 'DELIVERED', 'READ'] } },
          { hookStatus: { in: ['SENT', 'REPLIED'] } },
        ],
      },
    });
  });
});
