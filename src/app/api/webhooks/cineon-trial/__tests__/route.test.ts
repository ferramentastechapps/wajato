import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/lib/crm-pipeline', () => ({
  advanceContactCrmStage: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    company: {
      findFirst: vi.fn(),
    },
    contact: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    subscription: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { advanceContactCrmStage } from '@/lib/crm-pipeline';
import { prisma } from '@/lib/prisma';
import { POST } from '../route';

describe('POST /api/webhooks/cineon-trial', () => {
  const originalSecret = process.env.WAJATO_WEBHOOK_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.WAJATO_WEBHOOK_SECRET = 'segredo-teste';
    vi.mocked(prisma.company.findFirst).mockResolvedValue({
      id: 'company-cineon-id',
    } as never);
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.WAJATO_WEBHOOK_SECRET;
    else process.env.WAJATO_WEBHOOK_SECRET = originalSecret;
  });

  it('retorna 401 quando x-webhook-secret está ausente ou inválido', async () => {
    const resMissing = await POST(
      new Request('http://localhost/api/webhooks/cineon-trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '5516999990000', username: '123456' }),
      })
    );
    expect(resMissing.status).toBe(401);

    const resWrong = await POST(
      new Request('http://localhost/api/webhooks/cineon-trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': 'errado',
        },
        body: JSON.stringify({ phone: '5516999990000', username: '123456' }),
      })
    );
    expect(resWrong.status).toBe(401);
  });

  it('retorna 400 quando telefone ou username são inválidos', async () => {
    const resBadPhone = await POST(
      new Request('http://localhost/api/webhooks/cineon-trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': 'segredo-teste',
        },
        body: JSON.stringify({ phone: '123', username: '687762189' }),
      })
    );
    expect(resBadPhone.status).toBe(400);

    const resNoUser = await POST(
      new Request('http://localhost/api/webhooks/cineon-trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': 'segredo-teste',
        },
        body: JSON.stringify({ phone: '5516999991111', username: '' }),
      })
    );
    expect(resNoUser.status).toBe(400);
  });

  it('cria contato CineON, assinatura trial, tags, login na nota e move para Teste Gerado', async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.contact.create).mockResolvedValueOnce({
      id: 'contact-new-1',
      phone: '5516999991111',
    } as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.subscription.create).mockResolvedValueOnce({
      id: 'sub-trial-new-1',
    } as never);

    const res = await POST(
      new Request('http://localhost/api/webhooks/cineon-trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': 'segredo-teste',
        },
        body: JSON.stringify({
          phone: '16999991111',
          username: '687762189',
          app: 'zuxo',
          panel: 'painel_plus',
          dns: 'http://cdn.exemplo.com',
          expiresAt: '2026-12-22T20:00:00Z',
          referralCode: 'REF10',
          source: 'site',
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({
      ok: true,
      contactId: 'contact-new-1',
      subscriptionId: 'sub-trial-new-1',
      deduplicated: false,
    });

    expect(prisma.contact.create).toHaveBeenCalledWith({
      data: {
        phone: '5516999991111',
        tags: ['teste-gerado', 'app-zuxo', 'origem-site'],
        notes: 'Login Painel Plus: 687762189',
        companyId: 'company-cineon-id',
        referralCode: 'REF10',
      },
      select: { id: true, phone: true },
    });

    expect(advanceContactCrmStage).toHaveBeenCalledWith({
      contactId: 'contact-new-1',
      phone: '5516999991111',
      targetRole: 'TRIAL_GENERATED',
    });

    expect(prisma.subscription.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        contactId: 'contact-new-1',
        phone: '5516999991111',
        panel: 'painel_plus',
        username: '687762189',
        status: 'trial',
        connections: 1,
        expiresAt: new Date('2026-12-22T20:00:00Z'),
      }),
      select: { id: true },
    });
  });

  it('usa SmartPlay e expiresAt padrão quando expiresAt não é enviado', async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.contact.create).mockResolvedValueOnce({
      id: 'contact-smart-1',
      phone: '5516999992222',
    } as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.subscription.create).mockResolvedValueOnce({
      id: 'sub-smart-1',
    } as never);

    const res = await POST(
      new Request('http://localhost/api/webhooks/cineon-trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': 'segredo-teste',
        },
        body: JSON.stringify({
          phone: '5516999992222',
          username: '991122334',
          app: 'unitv',
          panel: 'smartplay',
          referralCode: null,
          source: 'site',
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(prisma.contact.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          notes: 'Login SmartPlay: 991122334',
          tags: ['teste-gerado', 'app-unitv', 'origem-site'],
        }),
      })
    );
    expect(prisma.subscription.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          panel: 'smartplay',
          username: '991122334',
          status: 'trial',
          expiresAt: expect.any(Date),
        }),
      })
    );
  });

  it('é idempotente quando telefone e username já existem', async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: 'contact-existing-1',
      tags: ['inbound', 'teste-gerado', 'app-zuxo', 'origem-site'],
      companyId: 'company-cineon-id',
    } as never);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({
      id: 'contact-existing-1',
      phone: '5516999993333',
    } as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-existing-1',
      status: 'trial',
      expiresAt: new Date(Date.now() + 3600_000),
      contactId: 'contact-existing-1',
    } as never);
    vi.mocked(prisma.subscription.update).mockResolvedValueOnce({} as never);

    const res = await POST(
      new Request('http://localhost/api/webhooks/cineon-trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': 'segredo-teste',
        },
        body: JSON.stringify({
          phone: '5516999993333',
          username: '687762189',
          app: 'zuxo',
          panel: 'painel_plus',
          source: 'site',
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({
      ok: true,
      contactId: 'contact-existing-1',
      subscriptionId: 'sub-existing-1',
      deduplicated: true,
    });
    expect(prisma.contact.create).not.toHaveBeenCalled();
    expect(prisma.subscription.create).not.toHaveBeenCalled();
    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: 'contact-existing-1' },
      data: {
        tags: ['inbound', 'teste-gerado', 'app-zuxo', 'origem-site'],
        notes: 'Login Painel Plus: 687762189',
      },
      select: { id: true, phone: true },
    });
  });
});
