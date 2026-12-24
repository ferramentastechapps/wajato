import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recordPaidRenewal, recordTrialSubscription } from '../subscriptions';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';

vi.mock('../prisma', () => ({
  prisma: {
    subscription: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    whatsAppInstance: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn(),
  },
}));

vi.mock('../crm-pipeline', () => ({
  advanceContactCrmStage: vi.fn().mockResolvedValue(undefined),
}));

describe('recordPaidRenewal confirmation message', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.subscription.update).mockResolvedValue({} as never);
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'inst-1', isOfficial: true, status: 'CONNECTED' } as never,
    ]);
    vi.mocked(evolutionApi.sendTextMessage).mockResolvedValue(null);
  });

  it('envia mensagem de confirmação com "Qualquer dúvida, fale com a gente."', async () => {
    vi.mocked(prisma.subscription.findUnique).mockResolvedValueOnce({
      id: 'sub-1',
      phone: '554388246012',
      username: '486695385',
      planName: '1 mês — 1 tela',
      status: 'active',
      expiresAt: new Date('2026-12-01T00:00:00Z'),
      contact: {
        id: 'c-1',
        companyId: 'comp-1',
        optOut: false,
        preferredInstanceName: 'inst-1',
      },
    } as never);

    const status = await recordPaidRenewal({
      subscriptionId: 'sub-1',
      username: '486695385',
      planName: '1 mês — 1 tela',
      expiresAt: '2027-01-01T00:00:00Z',
      source: 'manual',
    });

    expect(status).toBe('sent');
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'inst-1',
      '554388246012',
      '✅ Obrigado por manter seu Cine On ativo!\n\nSeu plano: 1 mês — 1 tela\nUsuário: 486695385\n\nQualquer dúvida, fale com a gente.'
    );
  });

  it('recordTrialSubscription preserva o horário exato de expiração do teste sem arredondar para 23:59 BRT', async () => {
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.subscription.create).mockResolvedValueOnce({} as never);

    await recordTrialSubscription({
      phone: '559181154917',
      contactId: 'c-trial',
      panel: 'Painel Plus',
      username: '587696836',
      planName: 'TESTE 6 HORAS',
      expiresAt: '2026-12-23 18:54:44',
      trialInstanceName: 'cineon',
    });

    expect(prisma.subscription.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'trial',
        expiresAt: new Date('2026-12-23T18:54:44-03:00'),
      }),
    });
  });
});
