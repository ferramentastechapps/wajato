import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  buildTrialEndingSoonMessage,
  buildTrialExpiredMessage,
  isTrialReadyForEndingAlert,
  resolveTrialRenewalLink,
  runTrialExpiryAlerts,
} from '../trial-alerts';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { sendSystemAlert } from '../system-alert';

vi.mock('../prisma', () => ({
  prisma: {
    subscription: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    whatsAppInstance: {
      findMany: vi.fn(),
    },
    chatMessage: {
      findFirst: vi.fn(),
    },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn(),
  },
}));

vi.mock('../system-alert', () => ({
  sendSystemAlert: vi.fn(),
}));

const BASE_NOW = new Date('2026-12-14T20:00:00.000Z');

describe('trial-alerts helpers', () => {
  it('isTrialReadyForEndingAlert dispara 1h antes em testes longos e na metade em testes de 1h', () => {
    const fourHourCreated = new Date(BASE_NOW.getTime() - 3 * 60 * 60_000);
    expect(
      isTrialReadyForEndingAlert(
        fourHourCreated,
        new Date(BASE_NOW.getTime() + 90 * 60_000),
        BASE_NOW
      )
    ).toBe(false);
    expect(
      isTrialReadyForEndingAlert(
        fourHourCreated,
        new Date(BASE_NOW.getTime() + 60 * 60_000),
        BASE_NOW
      )
    ).toBe(true);

    const oneHourCreated = new Date(BASE_NOW.getTime() - 15 * 60_000);
    expect(
      isTrialReadyForEndingAlert(
        oneHourCreated,
        new Date(BASE_NOW.getTime() + 45 * 60_000),
        BASE_NOW
      )
    ).toBe(false);
    expect(
      isTrialReadyForEndingAlert(
        new Date(BASE_NOW.getTime() - 30 * 60_000),
        new Date(BASE_NOW.getTime() + 30 * 60_000),
        BASE_NOW
      )
    ).toBe(true);
  });

  it('buildTrialEndingSoonMessage pergunta se gostou e ignora nome numérico', () => {
    const withName = buildTrialEndingSoonMessage({
      contactName: 'João',
      remainingMs: 55 * 60_000,
    });
    expect(withName).toContain('Olá João');
    expect(withName).toContain('cerca de 1 hora');
    expect(withName.toLowerCase()).toContain('gostando');

    const withPhoneAsName = buildTrialEndingSoonMessage({
      contactName: '+5511999999999',
      remainingMs: 25 * 60_000,
    });
    expect(withPhoneAsName).not.toContain('+5511999999999');
    expect(withPhoneAsName).toContain('cerca de 25 minutos');
  });

  it('buildTrialExpiredMessage inclui link de renovação quando disponível e evita link admin sem payUrl', () => {
    const withLink = buildTrialExpiredMessage({
      contactName: 'Maria',
      renewalLink: 'https://painelplus.site/#/checkout/abc/123',
    });
    expect(withLink).toContain('Olá Maria');
    expect(withLink).toContain('https://painelplus.site/#/checkout/abc/123');

    const withoutLink = buildTrialExpiredMessage({
      contactName: null,
      renewalLink: null,
    });
    expect(withoutLink).not.toContain('/subscriptions');
    expect(withoutLink.toLowerCase()).toContain('renovar');
  });

  it('resolveTrialRenewalLink prioriza payUrl e não usa /subscriptions como fallback', () => {
    const prev = process.env.RENEWAL_URL;
    delete process.env.RENEWAL_URL;
    expect(resolveTrialRenewalLink('https://pay.test/1')).toBe(
      'https://pay.test/1'
    );
    expect(resolveTrialRenewalLink(null)).toBeNull();
    process.env.RENEWAL_URL = prev;
  });
});

describe('runTrialExpiryAlerts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.subscription.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.subscription.update).mockResolvedValue({} as never);
    vi.mocked(evolutionApi.sendTextMessage).mockResolvedValue(null);
    vi.mocked(sendSystemAlert).mockResolvedValue(true);
    vi.mocked(prisma.chatMessage.findFirst).mockResolvedValue(null);
  });

  it('envia pergunta se gostou 1h antes e link de renovação quando encerra', async () => {
    vi.mocked(prisma.subscription.findMany)
      .mockResolvedValueOnce([
        {
          id: 'sub-expiring',
          phone: '5511999991111',
          username: 'teste1',
          createdAt: new Date(BASE_NOW.getTime() - 3 * 60 * 60_000),
          expiresAt: new Date(BASE_NOW.getTime() + 55 * 60_000),
          payUrl: 'https://painelplus.site/#/checkout/a/b',
          contact: {
            phone: '5511999991111',
            name: 'Carlos',
            companyId: 'comp-1',
            optOut: false,
          },
        } as never,
      ])
      .mockResolvedValueOnce([
        {
          id: 'sub-expired',
          phone: '5511999992222',
          username: 'teste2',
          createdAt: new Date(BASE_NOW.getTime() - 4 * 60 * 60_000),
          expiresAt: new Date(BASE_NOW.getTime() - 5 * 60_000),
          payUrl: 'https://painelplus.site/#/checkout/x/y',
          contact: null,
        } as never,
      ])
      .mockResolvedValueOnce([]); // activePaidPhones

    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      {
        name: 'chip-atendimento',
        isOfficial: true,
        healthScore: 95,
      } as never,
    ]);

    const res = await runTrialExpiryAlerts(BASE_NOW);

    expect(res).toEqual({
      endingSoonSent: 1,
      expiredSent: 1,
      skipped: 0,
      failed: 0,
    });
    expect(prisma.subscription.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({ status: 'trial', alertSentAt: null }),
      })
    );
    expect(prisma.subscription.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'trial',
          expiryNoticeSentAt: null,
        }),
      })
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(2);
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      1,
      'chip-atendimento',
      '5511999991111',
      expect.stringContaining('gostando')
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      2,
      'chip-atendimento',
      '5511999992222',
      expect.stringContaining('https://painelplus.site/#/checkout/x/y')
    );
    expect(sendSystemAlert).toHaveBeenCalledTimes(1);
  });

  it('pula opt-out e contatos que já têm assinatura paga ativa', async () => {
    vi.mocked(prisma.subscription.findMany)
      .mockResolvedValueOnce([
        {
          id: 'sub-optout',
          phone: '5511999993333',
          username: 'teste3',
          createdAt: new Date(BASE_NOW.getTime() - 3 * 60 * 60_000),
          expiresAt: new Date(BASE_NOW.getTime() + 45 * 60_000),
          payUrl: null,
          contact: {
            phone: '5511999993333',
            name: 'Ana',
            companyId: 'comp-1',
            optOut: true,
          },
        } as never,
      ])
      .mockResolvedValueOnce([
        {
          id: 'sub-already-paid',
          phone: '5511999994444',
          username: 'teste4',
          createdAt: new Date(BASE_NOW.getTime() - 4 * 60 * 60_000),
          expiresAt: new Date(BASE_NOW.getTime() - 5 * 60_000),
          payUrl: 'https://painelplus.site/#/checkout/z/w',
          contact: {
            phone: '5511999994444',
            name: 'Pedro',
            companyId: 'comp-1',
            optOut: false,
          },
        } as never,
      ])
      .mockResolvedValueOnce([{ phone: '5511999994444' } as never]);

    const res = await runTrialExpiryAlerts(BASE_NOW);

    expect(res).toEqual({
      endingSoonSent: 0,
      expiredSent: 0,
      skipped: 2,
      failed: 0,
    });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
    expect(sendSystemAlert).not.toHaveBeenCalled();
  });

  it('reverte flag se o envio falhar para tentar novamente no próximo ciclo', async () => {
    vi.mocked(prisma.subscription.findMany)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'sub-fail',
          phone: '5511999995555',
          username: 'teste5',
          createdAt: new Date(BASE_NOW.getTime() - 4 * 60 * 60_000),
          expiresAt: new Date(BASE_NOW.getTime() - 5 * 60_000),
          payUrl: 'https://painelplus.site/#/checkout/err/1',
          contact: null,
        } as never,
      ])
      .mockResolvedValueOnce([]);

    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-1', isOfficial: false, healthScore: 90 } as never,
    ]);
    vi.mocked(evolutionApi.sendTextMessage).mockRejectedValueOnce(
      new Error('Evolution offline')
    );

    const res = await runTrialExpiryAlerts(BASE_NOW);

    expect(res).toEqual({
      endingSoonSent: 0,
      expiredSent: 0,
      skipped: 0,
      failed: 1,
    });
    expect(prisma.subscription.update).toHaveBeenCalledWith({
      where: { id: 'sub-fail' },
      data: { expiryNoticeSentAt: null },
    });
    expect(sendSystemAlert).not.toHaveBeenCalled();
  });

  it('envia alerta de fim de teste pelo chip em que o lead conversou, não pelo oficial', async () => {
    vi.mocked(prisma.subscription.findMany)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'sub-spoken',
          phone: '5511999998888',
          username: 'teste_chip',
          createdAt: new Date(BASE_NOW.getTime() - 4 * 60 * 60_000),
          expiresAt: new Date(BASE_NOW.getTime() - 5 * 60_000),
          payUrl: 'https://painelplus.site/#/checkout/chip/1',
          contact: {
            phone: '5511999998888',
            name: 'Lucas',
            companyId: 'comp-1',
            optOut: false,
            preferredInstanceName: 'chip-vendedor-2',
          },
        } as never,
      ])
      .mockResolvedValueOnce([]);

    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-oficial', isOfficial: true, healthScore: 100 } as never,
      {
        name: 'chip-vendedor-2',
        isOfficial: false,
        healthScore: 80,
      } as never,
    ]);

    const res = await runTrialExpiryAlerts(BASE_NOW);

    expect(res).toEqual({
      endingSoonSent: 0,
      expiredSent: 1,
      skipped: 0,
      failed: 0,
    });
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'chip-vendedor-2',
      '5511999998888',
      expect.stringContaining('https://painelplus.site/#/checkout/chip/1')
    );
  });
});
