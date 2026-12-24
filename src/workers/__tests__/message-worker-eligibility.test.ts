import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type LoadedCampaignLog,
  validateLogEligibility,
} from '../message-worker-eligibility';
import { prisma } from '../../lib/prisma';
import {
  checkAndUpdateCampaignStatus,
  scheduleNextInCampaign,
} from '../message-worker-status';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    messageLog: {
      update: vi.fn().mockResolvedValue({}),
      findFirst: vi.fn().mockResolvedValue(null),
    },
  },
}));

vi.mock('../../lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../message-worker-status', () => ({
  checkAndUpdateCampaignStatus: vi.fn().mockResolvedValue(undefined),
  scheduleNextInCampaign: vi.fn().mockResolvedValue(undefined),
}));

function makeLog(
  overrides: Partial<LoadedCampaignLog> = {}
): LoadedCampaignLog {
  return {
    id: 'log-1',
    campaignId: 'camp-1',
    contactId: 'contact-1',
    status: 'PENDING',
    contact: {
      id: 'contact-1',
      phone: '5522998152241',
      optOut: false,
      tags: [],
    },
    campaign: {
      id: 'camp-1',
      status: 'SENDING',
      delayMin: 480,
      delayMax: 570,
      template: {
        name: 'Extrair contatos de achadinhos',
      },
      group: null,
    },
    ...overrides,
  } as unknown as LoadedCampaignLog;
}

describe('validateLogEligibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pula duplicata de template com delay de 1s e atualiza status da campanha', async () => {
    const log = makeLog({
      contact: {
        id: 'contact-1',
        phone: '5522998152241',
        optOut: false,
        tags: ['template:Extrair contatos de achadinhos'],
      } as LoadedCampaignLog['contact'],
    });

    const eligible = await validateLogEligibility(log, {
      messageLogId: 'log-1',
      campaignId: 'camp-1',
      contactId: 'contact-1',
      phone: '5522998152241',
    });

    expect(eligible).toBe(false);
    expect(prisma.messageLog.update).toHaveBeenCalledWith({
      where: { id: 'log-1' },
      data: {
        status: 'FAILED',
        error:
          'Duplicata prevenida: contato já recebeu template "Extrair contatos de achadinhos"',
      },
    });
    expect(checkAndUpdateCampaignStatus).toHaveBeenCalledWith('camp-1');
    expect(scheduleNextInCampaign).toHaveBeenCalledWith('camp-1', 1000);
  });

  it('permite envio quando contato ainda não recebeu o template', async () => {
    const log = makeLog();

    const eligible = await validateLogEligibility(log, {
      messageLogId: 'log-1',
      campaignId: 'camp-1',
      contactId: 'contact-1',
      phone: '5522998152241',
    });

    expect(eligible).toBe(true);
    expect(prisma.messageLog.update).not.toHaveBeenCalled();
    expect(scheduleNextInCampaign).not.toHaveBeenCalled();
  });

  it('ignora imediatamente um log que já está FAILED sem tentar reenviar', async () => {
    const log = makeLog({ status: 'FAILED' } as Partial<LoadedCampaignLog>);

    const eligible = await validateLogEligibility(log, {
      messageLogId: 'log-1',
      campaignId: 'camp-1',
      contactId: 'contact-1',
      phone: '5522998152241',
    });

    expect(eligible).toBe(false);
    expect(prisma.messageLog.update).not.toHaveBeenCalled();
  });

  it('bloqueia contato com tag falha-envio e marca log como FAILED sem tentar envio', async () => {
    const log = makeLog({
      contact: {
        id: 'contact-1',
        phone: '5522998152241',
        optOut: false,
        tags: ['falha-envio'],
      } as LoadedCampaignLog['contact'],
    });

    const eligible = await validateLogEligibility(log, {
      messageLogId: 'log-1',
      campaignId: 'camp-1',
      contactId: 'contact-1',
      phone: '5522998152241',
    });

    expect(eligible).toBe(false);
    expect(prisma.messageLog.update).toHaveBeenCalledWith({
      where: { id: 'log-1' },
      data: {
        status: 'FAILED',
        error: 'Número bloqueado: falha de envio anterior',
      },
    });
    expect(scheduleNextInCampaign).toHaveBeenCalledWith('camp-1', 1000);
  });

  it('bloqueia número que já teve falha de envio em campanha anterior', async () => {
    vi.mocked(prisma.messageLog.findFirst).mockResolvedValueOnce({
      id: 'old-failed-log',
    } as never);
    const log = makeLog();

    const eligible = await validateLogEligibility(log, {
      messageLogId: 'log-1',
      campaignId: 'camp-1',
      contactId: 'contact-1',
      phone: '5522998152241',
    });

    expect(eligible).toBe(false);
    expect(prisma.messageLog.update).toHaveBeenCalledWith({
      where: { id: 'log-1' },
      data: {
        status: 'FAILED',
        error: 'Número bloqueado: falha de envio anterior',
      },
    });
    expect(scheduleNextInCampaign).toHaveBeenCalledWith('camp-1', 1000);
  });
});
