import { describe, expect, it } from 'vitest';
import {
  buildPlanLabel,
  computeExpiresAtFromPreset,
  formatPhoneDisplay,
  formatPlanParts,
  isPhoneLikeName,
} from '@/components/subscriptions/subscriptions-types';
import {
  buildSubscriptionPayload,
  computeSubscriptionStats,
  filterAndSortSubscriptions,
  filterCampaignLeads,
} from '@/components/subscriptions/subscriptions-helpers';
import type {
  CampaignLead,
  Subscription,
} from '@/components/subscriptions/subscriptions-types';

const BASE_SUB: Subscription = {
  id: 'sub-1',
  phone: '5516991677954',
  panel: 'painel_plus',
  username: '413922393',
  planName: '3 meses — 1 tela',
  connections: 1,
  expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
  payUrl: 'https://painelplus.site/#/checkout/abc',
  status: 'active',
  warnedAt: null,
  contact: {
    id: 'c-1',
    name: 'Thiago Assis',
    phone: '5516991677954',
  },
  campaignOrigin: {
    campaignId: 'camp-1',
    campaignName: 'Disparo Dezembro',
    sentAt: '2026-12-10T12:00:00.000Z',
    repliedAt: '2026-12-10T13:00:00.000Z',
  },
  createdAt: '2026-12-10T14:00:00.000Z',
  updatedAt: '2026-12-10T14:00:00.000Z',
};

describe('subscriptions-types helpers', () => {
  it('calcula vencimento e rótulo de plano para tempo e telas selecionados', () => {
    const base = new Date('2026-12-16T14:00:00-03:00');
    const exp1m = computeExpiresAtFromPreset('1m', base);
    const exp3m = computeExpiresAtFromPreset('3m', base);
    const exp3h = computeExpiresAtFromPreset('3h', base);

    expect(exp1m).toBe('2027-01-16T23:59');
    expect(exp3m).toBe('2027-03-16T23:59');
    expect(exp3h).toBe('2026-12-16T17:00');

    expect(buildPlanLabel('1m', '1')).toBe('1 mês — 1 tela');
    expect(buildPlanLabel('3m', '2')).toBe('3 meses — 2 telas');
    expect(buildPlanLabel('6h', '1')).toBe('6 horas — 1 tela');
  });

  it('detecta nomes que na verdade são telefones e formata telefones BR', () => {
    expect(isPhoneLikeName(null)).toBe(true);
    expect(isPhoneLikeName('+55 91 8188-3236')).toBe(true);
    expect(isPhoneLikeName('5516999999999')).toBe(true);
    expect(isPhoneLikeName('Thiago Assis')).toBe(false);

    expect(formatPhoneDisplay('5516991677954')).toBe('(16) 99167-7954');
    expect(formatPlanParts('3 meses — 2 telas', 2)).toEqual({
      title: '3 meses — 2 telas',
      screens: '2 telas',
    });
  });
});

describe('subscriptions-helpers', () => {
  it('calcula estatísticas incluindo vencendo em 3 dias e origem em disparos', () => {
    const trialSub: Subscription = {
      ...BASE_SUB,
      id: 'sub-2',
      phone: '5516999990000',
      username: 'teste123',
      status: 'trial',
      campaignOrigin: null,
      contact: { id: 'c-2', name: null, phone: '5516999990000' },
    };
    const leads: CampaignLead[] = [
      {
        contactId: 'c-3',
        name: 'Maria',
        phone: '5511988887777',
        tags: [],
        campaignId: 'camp-1',
        campaignName: 'Disparo Dezembro',
        sentAt: null,
        repliedAt: '2026-12-15T10:00:00.000Z',
        latestSubscription: null,
      },
    ];

    const stats = computeSubscriptionStats([BASE_SUB, trialSub], leads);
    expect(stats).toEqual({
      total: 2,
      active: 1,
      expiringSoon: 1,
      trial: 1,
      expired: 0,
      pendingLeads: 1,
      convertedFromCampaigns: 1,
    });
  });

  it('filtra por aba, painel, telas, busca e leads de disparos', () => {
    const otherSub: Subscription = {
      ...BASE_SUB,
      id: 'sub-2',
      panel: 'smartplay',
      connections: 2,
      status: 'expired',
      campaignOrigin: null,
      contact: { id: 'c-2', name: 'Milena', phone: '5516994366920' },
    };

    expect(
      filterAndSortSubscriptions({
        subscriptions: [BASE_SUB, otherSub],
        activeTab: 'disparos',
        search: 'dezembro',
        panelFilter: 'all',
        screensFilter: 'all',
        sortBy: 'expiry_asc',
      }).map((s) => s.id)
    ).toEqual(['sub-1']);

    expect(
      filterAndSortSubscriptions({
        subscriptions: [BASE_SUB, otherSub],
        activeTab: 'all',
        search: '',
        panelFilter: 'smartplay',
        screensFilter: '2',
        sortBy: 'name_asc',
      }).map((s) => s.id)
    ).toEqual(['sub-2']);

    const leads: CampaignLead[] = [
      {
        contactId: 'c-3',
        name: 'Carlos',
        phone: '5511977776666',
        tags: [],
        campaignId: 'camp-2',
        campaignName: 'Promo Natal',
        sentAt: null,
        repliedAt: '2026-12-15T10:00:00.000Z',
        latestSubscription: null,
      },
    ];
    expect(filterCampaignLeads(leads, 'natal')).toHaveLength(1);
    expect(filterCampaignLeads(leads, 'inexistente')).toHaveLength(0);
  });

  it('monta payload manual preservando nome, tempo e telas', () => {
    const payload = buildSubscriptionPayload({
      name: '  Milena  ',
      phone: '16994366920',
      panel: 'painel_plus',
      username: '889213562',
      durationPreset: '3m',
      planName: '3 meses — 2 telas',
      connections: '2',
      expiresAt: '2027-03-16T14:00',
      payUrl: '',
      status: 'active',
    });

    expect(payload.name).toBe('Milena');
    expect(payload.connections).toBe(2);
    expect(payload.planName).toBe('3 meses — 2 telas');
    expect(payload.status).toBe('active');
    expect(payload.expiresAt).toBeTruthy();
  });

  it('computeExpiresAtFromPreset fixa 23:59 para planos mensais e mantém hora exata para testes', () => {
    const base = new Date('2026-12-19T14:35:00-03:00');
    expect(computeExpiresAtFromPreset('1m', base)).toBe('2027-01-19T23:59');
    expect(computeExpiresAtFromPreset('3h', base)).toBe('2026-12-19T17:35');
  });

  it('trata assinatura ativa com expiresAt no passado como vencida nas estatísticas e abas', () => {
    const overdueActive: Subscription = {
      ...BASE_SUB,
      id: 'sub-overdue',
      status: 'active',
      expiresAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    };

    const stats = computeSubscriptionStats([overdueActive], []);
    expect(stats.active).toBe(0);
    expect(stats.expired).toBe(1);
    expect(stats.convertedFromCampaigns).toBe(0);

    expect(
      filterAndSortSubscriptions({
        subscriptions: [overdueActive],
        activeTab: 'active',
        search: '',
        panelFilter: 'all',
        screensFilter: 'all',
        sortBy: 'expiry_asc',
      })
    ).toHaveLength(0);

    expect(
      filterAndSortSubscriptions({
        subscriptions: [overdueActive],
        activeTab: 'expired',
        search: '',
        panelFilter: 'all',
        screensFilter: 'all',
        sortBy: 'expiry_asc',
      }).map((s) => s.id)
    ).toEqual(['sub-overdue']);
  });
});
