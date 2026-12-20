import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  pickInstanceForContact,
  pickInstanceWithFallback,
  runExpiryWarnings,
  sendManualSubscriptionNotice,
} from '../subscriptions-warnings';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';

vi.mock('../prisma', () => ({
  prisma: {
    contact: {
      findFirst: vi.fn(),
    },
    whatsAppInstance: {
      findMany: vi.fn(),
    },
    chatMessage: {
      findFirst: vi.fn(),
    },
    subscription: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn(),
  },
}));

describe('subscriptions-warnings instance selection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.contact.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.chatMessage.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.subscription.update).mockResolvedValue({} as never);
    vi.mocked(evolutionApi.sendTextMessage).mockResolvedValue(null);
  });

  it('usa o chip em que o lead conversou (preferredInstanceName) em vez do chip oficial', async () => {
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-oficial', isOfficial: true, healthScore: 100 } as never,
      { name: 'chip-lead', isOfficial: false, healthScore: 80 } as never,
    ]);

    const picked = await pickInstanceForContact(
      'comp-1',
      '5516999991111',
      'chip-lead'
    );

    expect(picked?.name).toBe('chip-lead');
  });

  it('usa o chip da conversa mais recente (ChatMessage) antes do chip oficial quando não há preferredInstanceName', async () => {
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-oficial', isOfficial: true, healthScore: 100 } as never,
      { name: 'chip-conversa', isOfficial: false, healthScore: 85 } as never,
    ]);
    vi.mocked(prisma.chatMessage.findFirst).mockResolvedValueOnce({
      instanceName: 'chip-conversa',
    } as never);

    const picked = await pickInstanceForContact(
      'comp-1',
      '5516999992222',
      null
    );

    expect(picked?.name).toBe('chip-conversa');
  });

  it('cai para o chip oficial quando o lead nunca conversou com nenhum chip', async () => {
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-secundario', isOfficial: false, healthScore: 100 } as never,
      { name: 'chip-oficial', isOfficial: true, healthScore: 80 } as never,
    ]);

    const picked = await pickInstanceForContact(
      'comp-1',
      '5516999993333',
      null
    );

    expect(picked?.name).toBe('chip-oficial');
  });

  it('faz fallback para outro chip conectado se o preferredInstanceName estiver desconectado', async () => {
    vi.mocked(prisma.whatsAppInstance.findMany)
      .mockResolvedValueOnce([
        { name: 'chip-oficial', isOfficial: true, healthScore: 95 } as never,
        { name: 'chip-extra', isOfficial: false, healthScore: 80 } as never,
      ])
      .mockResolvedValueOnce([]); // findConnectedInstanceByName para chip-desconectado

    const picked = await pickInstanceForContact(
      'comp-1',
      '5516999994444',
      'chip-desconectado'
    );

    expect(picked?.name).toBe('chip-oficial');
  });

  it('pickInstanceWithFallback busca preferredInstanceName no contato quando omitido', async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValue({
      preferredInstanceName: 'chip-atendimento-2',
    } as never);
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-oficial', isOfficial: true, healthScore: 100 } as never,
      {
        name: 'chip-atendimento-2',
        isOfficial: false,
        healthScore: 90,
      } as never,
    ]);

    const picked = await pickInstanceWithFallback('comp-1', '5516999995555');

    expect(picked?.name).toBe('chip-atendimento-2');
  });

  it('sendManualSubscriptionNotice envia pelo chip do lead ou pelo chip sobrescrito manualmente', async () => {
    vi.mocked(prisma.subscription.findUnique).mockResolvedValue({
      id: 'sub-1',
      phone: '5516999996666',
      username: 'user1',
      status: 'trial',
      expiresAt: new Date('2026-12-20T12:00:00Z'),
      payUrl: 'https://pay.test/1',
      contact: {
        companyId: 'comp-1',
        optOut: false,
        preferredInstanceName: 'chip-lead',
      },
    } as never);
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-oficial', isOfficial: true, healthScore: 100 } as never,
      { name: 'chip-lead', isOfficial: false, healthScore: 90 } as never,
      { name: 'chip-outro', isOfficial: false, healthScore: 85 } as never,
    ]);

    const resDefault = await sendManualSubscriptionNotice('sub-1');
    expect(resDefault).toEqual({ result: 'sent', instanceName: 'chip-lead' });
    expect(evolutionApi.sendTextMessage).toHaveBeenLastCalledWith(
      'chip-lead',
      '5516999996666',
      expect.any(String)
    );

    const resOverride = await sendManualSubscriptionNotice(
      'sub-1',
      'chip-outro'
    );
    expect(resOverride).toEqual({ result: 'sent', instanceName: 'chip-outro' });
    expect(evolutionApi.sendTextMessage).toHaveBeenLastCalledWith(
      'chip-outro',
      '5516999996666',
      expect.any(String)
    );
  });

  it('runExpiryWarnings envia aviso de 3 dias pelo chip que conversou com o lead', async () => {
    const expiresIn2Days = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    vi.mocked(prisma.subscription.findMany).mockResolvedValue([
      {
        id: 'sub-due',
        phone: '5516999997777',
        expiresAt: expiresIn2Days,
        warnedAt: null,
        payUrl: 'https://pay.test/2',
        contact: {
          id: 'c-1',
          companyId: 'comp-1',
          optOut: false,
          preferredInstanceName: 'chip-vendedor',
        },
      } as never,
    ]);
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-oficial', isOfficial: true, healthScore: 100 } as never,
      { name: 'chip-vendedor', isOfficial: false, healthScore: 85 } as never,
    ]);

    const res = await runExpiryWarnings();

    expect(res).toEqual({ sent: 1, skipped: 0, failed: 0 });
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'chip-vendedor',
      '5516999997777',
      expect.stringContaining('vence')
    );
  });

  it('sendManualSubscriptionNotice usa texto de vencido quando assinatura active já passou de expiresAt', async () => {
    vi.mocked(prisma.subscription.findUnique).mockResolvedValue({
      id: 'sub-overdue',
      phone: '5516991677954',
      username: 'thiagoassis1',
      status: 'active',
      expiresAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      payUrl: null,
      contact: {
        companyId: 'comp-1',
        optOut: false,
        preferredInstanceName: 'cineon',
      },
    } as never);
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'cineon', isOfficial: true, status: 'CONNECTED' } as never,
    ]);

    const res = await sendManualSubscriptionNotice('sub-overdue');
    expect(res).toEqual({ result: 'sent', instanceName: 'cineon' });
    expect(evolutionApi.sendTextMessage).toHaveBeenLastCalledWith(
      'cineon',
      '5516991677954',
      expect.stringContaining('venceu em')
    );
  });
});
