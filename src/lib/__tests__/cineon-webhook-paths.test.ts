import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../cineon-webhook', () => ({
  notifyCineonSubscriptionActivated: vi.fn().mockResolvedValue(true),
}));

vi.mock('../auth', () => ({
  getSessionUser: vi.fn().mockResolvedValue({
    id: 'user-1',
    role: 'ADMIN',
    companyId: 'comp-1',
  }),
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../crm-pipeline', () => ({
  advanceContactCrmStage: vi.fn().mockResolvedValue(true),
  getDefaultNewLeadStageId: vi.fn().mockResolvedValue('stage-1'),
}));

vi.mock('../chatbot/checkout-link', () => ({
  findConversationCheckoutLink: vi.fn().mockResolvedValue(null),
}));

vi.mock('../prisma', () => ({
  prisma: {
    company: {
      findFirst: vi.fn().mockResolvedValue({ id: 'comp-1' }),
    },
    contact: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'contact-1',
        name: 'Teste',
        companyId: 'comp-1',
        preferredInstanceName: null,
      }),
      findUnique: vi.fn().mockResolvedValue({ tags: [], notes: null }),
      create: vi.fn().mockResolvedValue({ id: 'contact-1' }),
      update: vi.fn().mockResolvedValue({}),
    },
    whatsAppInstance: {
      findUnique: vi.fn().mockResolvedValue({ companyId: 'comp-1' }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    subscription: {
      create: vi.fn(),
      update: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

import { notifyCineonSubscriptionActivated } from '../cineon-webhook';
import { prisma } from '../prisma';
import { createSubscriptionRecord } from '../repositories/subscription-repository';
import { recordPaidRenewal } from '../subscriptions';
import { confirmSubscriptionFromReceipt } from '../subscriptions-receipt';
import { PUT } from '../../app/api/subscriptions/[id]/route';

describe('Caminhos que disparam notifyCineonSubscriptionActivated', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('createSubscriptionRecord dispara apenas quando status === active', async () => {
    vi.mocked(prisma.subscription.create).mockResolvedValueOnce({
      id: 'sub-created-active',
      phone: '5511999990001',
      status: 'active',
      contact: { referralCode: 'ABC123' },
    } as never);

    await createSubscriptionRecord({
      phone: '11999990001',
      panel: 'painel_plus',
      username: 'u1',
      planName: '1 mês',
      connections: 1,
      expiresAt: new Date(Date.now() + 86400_000),
      payUrl: null,
      status: 'active',
    });

    expect(notifyCineonSubscriptionActivated).toHaveBeenCalledTimes(1);
    expect(notifyCineonSubscriptionActivated).toHaveBeenCalledWith({
      subscriptionId: 'sub-created-active',
      phone: '5511999990001',
      referralCode: 'ABC123',
    });

    vi.clearAllMocks();
    vi.mocked(prisma.subscription.create).mockResolvedValueOnce({
      id: 'sub-created-trial',
      phone: '5511999990002',
      status: 'trial',
    } as never);

    await createSubscriptionRecord({
      phone: '11999990002',
      panel: 'painel_plus',
      username: 'u2',
      planName: null,
      connections: 1,
      expiresAt: new Date(Date.now() + 3600_000),
      payUrl: null,
      status: 'trial',
    });

    expect(notifyCineonSubscriptionActivated).not.toHaveBeenCalled();
  });

  it('recordPaidRenewal dispara ao passar de trial/expired para active e não repete se já era active', async () => {
    vi.mocked(prisma.subscription.findUnique).mockResolvedValueOnce({
      id: 'sub-trial',
      phone: '5511999990003',
      username: 'u3',
      planName: '1 mês',
      status: 'trial',
      expiresAt: new Date(Date.now() + 3600_000),
      contact: {
        id: 'contact-1',
        companyId: 'comp-1',
        optOut: true,
        preferredInstanceName: null,
      },
    } as never);
    vi.mocked(prisma.subscription.update).mockResolvedValueOnce({} as never);

    await recordPaidRenewal({
      subscriptionId: 'sub-trial',
      username: 'u3',
      expiresAt: new Date(Date.now() + 86400_000),
      source: 'manual',
    });

    expect(notifyCineonSubscriptionActivated).toHaveBeenCalledTimes(1);
    expect(notifyCineonSubscriptionActivated).toHaveBeenCalledWith({
      subscriptionId: 'sub-trial',
      phone: '5511999990003',
    });

    vi.clearAllMocks();
    vi.mocked(prisma.subscription.findUnique).mockResolvedValueOnce({
      id: 'sub-already-active',
      phone: '5511999990004',
      username: 'u4',
      planName: '1 mês',
      status: 'active',
      expiresAt: new Date(Date.now() + 86400_000),
      contact: {
        id: 'contact-1',
        companyId: 'comp-1',
        optOut: true,
        preferredInstanceName: null,
      },
    } as never);
    vi.mocked(prisma.subscription.update).mockResolvedValueOnce({} as never);

    await recordPaidRenewal({
      subscriptionId: 'sub-already-active',
      username: 'u4',
      expiresAt: new Date(Date.now() + 172800_000),
      source: 'manual',
    });

    expect(notifyCineonSubscriptionActivated).not.toHaveBeenCalled();
  });

  it('confirmSubscriptionFromReceipt dispara em novo assinante e conversão de trial', async () => {
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.subscription.create).mockResolvedValueOnce({
      id: 'sub-receipt-new',
    } as never);

    await confirmSubscriptionFromReceipt({
      phone: '11999990005',
      months: 1,
      connections: 1,
    });

    expect(notifyCineonSubscriptionActivated).toHaveBeenCalledWith({
      subscriptionId: 'sub-receipt-new',
      phone: '5511999990005',
      referralCode: null,
    });

    vi.clearAllMocks();
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-receipt-trial',
      contactId: 'contact-1',
      phone: '5511999990006',
      panel: 'painel_plus',
      username: 'u6',
      connections: 1,
      status: 'trial',
      expiresAt: new Date(Date.now() + 3600_000),
      payUrl: null,
    } as never);
    vi.mocked(prisma.subscription.update).mockResolvedValueOnce({} as never);

    await confirmSubscriptionFromReceipt({
      phone: '11999990006',
      months: 1,
      connections: 1,
    });

    expect(notifyCineonSubscriptionActivated).toHaveBeenCalledWith({
      subscriptionId: 'sub-receipt-trial',
      phone: '5511999990006',
      referralCode: null,
    });
  });

  it('PUT /api/subscriptions/[id] dispara quando muda de expired/trial para active', async () => {
    vi.mocked(prisma.subscription.findUnique).mockResolvedValueOnce({
      id: 'sub-put-1',
      contactId: 'contact-1',
      phone: '5511999990007',
      status: 'expired',
      expiresAt: new Date(Date.now() - 86400_000),
    } as never);
    vi.mocked(prisma.subscription.update).mockResolvedValueOnce({
      id: 'sub-put-1',
      contactId: 'contact-1',
      phone: '5511999990007',
      status: 'active',
    } as never);

    const futureIso = new Date(Date.now() + 86400_000 * 30).toISOString();
    const res = await PUT(
      new Request('http://localhost/api/subscriptions/sub-put-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'active', expiresAt: futureIso }),
      }),
      { params: Promise.resolve({ id: 'sub-put-1' }) }
    );

    expect(res.status).toBe(200);
    expect(notifyCineonSubscriptionActivated).toHaveBeenCalledTimes(1);
    expect(notifyCineonSubscriptionActivated).toHaveBeenCalledWith({
      subscriptionId: 'sub-put-1',
      phone: '5511999990007',
    });
  });
});
