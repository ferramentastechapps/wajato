import zlib from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../prisma';
import { advanceContactCrmStage } from '../crm-pipeline';
import { extractPdfTextFromBase64 } from '../chatbot/pdf-text';
import { parseConfirmPaymentArgs } from '../chatbot/payment-receipt';
import { extractLatestCheckoutLink } from '../chatbot/checkout-link';
import { formatDatetimeLocalBRT } from '../subscriptions-expiry';
import { confirmSubscriptionFromReceipt } from '../subscriptions-receipt';

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../crm-pipeline', () => ({
  advanceContactCrmStage: vi.fn().mockResolvedValue(true),
  getDefaultNewLeadStageId: vi.fn().mockResolvedValue('stage-new-lead'),
}));

vi.mock('../prisma', () => ({
  prisma: {
    contact: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
    chatMessage: { findMany: vi.fn().mockResolvedValue([]) },
    chatbotLog: { findMany: vi.fn().mockResolvedValue([]) },
    whatsAppInstance: { findUnique: vi.fn().mockResolvedValue(null) },
    subscription: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

export function buildMinimalFlatePdfBase64(text: string): string {
  const escaped = text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  const content = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const compressed = zlib.deflateSync(Buffer.from(content, 'latin1'));
  const header = Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n`,
    'latin1'
  );
  const footer = Buffer.from('\nendstream\nendobj\n%%EOF', 'latin1');
  return Buffer.concat([header, compressed, footer]).toString('base64');
}

describe('parseConfirmPaymentArgs & helpers', () => {
  it('faz parse de key=value ignorando placeholders vazios', () => {
    expect(
      parseConfirmPaymentArgs(
        'months=3;connections=2;username=vazio;plan=3 meses - 2 telas;amount=R$ 50,00'
      )
    ).toEqual({
      months: 3,
      connections: 2,
      planName: '3 meses - 2 telas',
      amount: 'R$ 50,00',
    });
  });

  it('usa padrões seguros para entrada vazia ou natural', () => {
    expect(parseConfirmPaymentArgs('')).toEqual({ months: 1, connections: 1 });
    expect(parseConfirmPaymentArgs('6 meses 2 telas')).toEqual({
      months: 6,
      connections: 2,
    });
  });

  it('extrai o último link de checkout do Painel Plus em um texto', () => {
    const link = 'https://painelplus.site/#/checkout/mVLlJEKWQw/kaL4VlAzWg';
    expect(extractLatestCheckoutLink(`Pague aqui: *${link}*`)).toBe(link);
    expect(extractLatestCheckoutLink('Sem link aqui')).toBeNull();
  });

  it('extrai texto de comprovante PDF com FlateDecode', () => {
    const pdfB64 = buildMinimalFlatePdfBase64(
      'Comprovante de pagamento Pix R$ 20,00 Concluido'
    );
    const extracted = extractPdfTextFromBase64(pdfB64);
    expect(extracted).toContain('Comprovante de pagamento Pix');
    expect(extracted).toContain('20,00');
  });

  it('retorna null para entrada inválida no extrator de PDF', () => {
    expect(
      extractPdfTextFromBase64(Buffer.from('not-a-pdf').toString('base64'))
    ).toBeNull();
  });
});

describe('confirmSubscriptionFromReceipt', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValue({
      companyId: 'comp-1',
    } as never);
    vi.mocked(prisma.chatMessage.findMany).mockResolvedValue([]);
    vi.mocked(prisma.chatbotLog.findMany).mockResolvedValue([]);
  });

  it('cadastra cliente novo como assinante ativo e vincula link de checkout da conversa', async () => {
    const checkoutUrl =
      'https://painelplus.site/#/checkout/mVLlJEKWQw/kaL4VlAzWg';
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.contact.create).mockResolvedValueOnce({
      id: 'contact-new',
    } as never);
    vi.mocked(prisma.contact.findUnique)
      .mockResolvedValueOnce({ tags: [] } as never)
      .mockResolvedValueOnce({ notes: null } as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.subscription.create).mockResolvedValueOnce({
      id: 'sub-new-1',
    } as never);

    const outcome = await confirmSubscriptionFromReceipt({
      phone: '5511987072081',
      contactName: 'Ananda',
      instanceName: 'cineon',
      months: 1,
      connections: 1,
      conversationText: `Link para renovar: ${checkoutUrl}`,
    });

    expect(outcome.success).toBe(true);
    expect(outcome.isNewSubscriber).toBe(true);
    expect(outcome.createdNewRecord).toBe(true);
    expect(outcome.payUrl).toBe(checkoutUrl);
    expect(outcome.expiresAt).toBeInstanceOf(Date);
    expect(formatDatetimeLocalBRT(outcome.expiresAt as Date)).toMatch(
      /T23:59$/
    );
    expect(prisma.subscription.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        contactId: 'contact-new',
        phone: '5511987072081',
        panel: 'painel_plus',
        username: 'cliente_2081',
        planName: '1 mês — 1 tela',
        connections: 1,
        payUrl: checkoutUrl,
        status: 'active',
      }),
    });
    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: 'contact-new' },
      data: { tags: ['assinante'] },
    });
    expect(advanceContactCrmStage).toHaveBeenCalledWith({
      contactId: 'contact-new',
      phone: '5511987072081',
      targetRole: 'SIGNED_UP',
    });
  });

  it('converte assinatura em teste para ativa e preserva dados existentes', async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: 'contact-trial',
      name: 'Ananda',
      companyId: 'comp-1',
      preferredInstanceName: 'cineon',
    } as never);
    vi.mocked(prisma.contact.findUnique).mockResolvedValueOnce({
      tags: ['teste-gerado'],
    } as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-trial-1',
      contactId: 'contact-trial',
      phone: '5511987072081',
      panel: 'painel_plus',
      username: 'ananda99',
      connections: 1,
      status: 'trial',
      expiresAt: new Date(Date.now() + 3600_000),
      payUrl: 'https://painelplus.site/#/checkout/mVLlJEKWQw/kaL4VlAzWg',
    } as never);
    vi.mocked(prisma.subscription.update).mockResolvedValueOnce({} as never);

    const outcome = await confirmSubscriptionFromReceipt({
      phone: '5511987072081',
      contactName: 'Ananda',
      instanceName: 'cineon',
      months: 1,
      connections: 1,
    });

    expect(outcome.success).toBe(true);
    expect(outcome.isNewSubscriber).toBe(true);
    expect(outcome.createdNewRecord).toBe(false);
    expect(outcome.username).toBe('ananda99');
    expect(outcome.expiresAt).toBeInstanceOf(Date);
    expect(formatDatetimeLocalBRT(outcome.expiresAt as Date)).toMatch(
      /T23:59$/
    );
    expect(prisma.subscription.update).toHaveBeenCalledWith({
      where: { id: 'sub-trial-1' },
      data: expect.objectContaining({
        status: 'active',
        planName: '1 mês — 1 tela',
        connections: 1,
        warnedAt: null,
      }),
    });
    expect(advanceContactCrmStage).toHaveBeenCalledWith({
      contactId: 'contact-trial',
      phone: '5511987072081',
      targetRole: 'SIGNED_UP',
    });
  });

  it('estende vencimento a partir do vencimento atual quando assinante ativo renova', async () => {
    const futureExpiry = new Date('2027-01-15T12:00:00.000Z');
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: 'contact-active',
      name: 'Carlos',
      companyId: 'comp-1',
      preferredInstanceName: 'cineon',
    } as never);
    vi.mocked(prisma.contact.findUnique).mockResolvedValueOnce({
      tags: ['assinante'],
    } as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-active-1',
      contactId: 'contact-active',
      phone: '5511988887777',
      panel: 'painel_plus',
      username: 'carlos10',
      connections: 1,
      status: 'active',
      expiresAt: futureExpiry,
      payUrl: null,
    } as never);
    vi.mocked(prisma.subscription.update).mockResolvedValueOnce({} as never);

    const outcome = await confirmSubscriptionFromReceipt({
      phone: '5511988887777',
      instanceName: 'cineon',
      months: 3,
      connections: 1,
    });

    expect(outcome.success).toBe(true);
    expect(outcome.isNewSubscriber).toBe(false);
    expect(outcome.expiresAt?.getUTCMonth()).toBe(3);
  });
});
