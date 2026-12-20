import { describe, expect, it } from 'vitest';
import {
  buildPeriodSinceDate,
  parseAnalyticsPeriod,
} from '../analytics/periods';
import {
  computeConversionMetrics,
  type ConversionContactMeta,
  type ConversionDispatchLogRow,
  type ConversionSubscriptionRow,
} from '../conversion-metrics';

function makeContact(
  partial: Partial<ConversionContactMeta> = {}
): ConversionContactMeta {
  return {
    id: 'c-1',
    phone: '5511999990001',
    companyId: null,
    tags: [],
    notes: null,
    stageName: null,
    createdAt: new Date('2026-12-01T12:00:00Z'),
    updatedAt: new Date('2026-12-01T12:00:00Z'),
    ...partial,
  };
}

function makeSub(
  partial: Partial<ConversionSubscriptionRow> = {}
): ConversionSubscriptionRow {
  return {
    id: 'sub-1',
    contactId: 'c-1',
    phone: '5511999990001',
    status: 'trial',
    username: 'teste1234',
    planName: 'Zuxo',
    expiresAt: new Date('2026-12-20T02:59:59Z'),
    trialInstanceName: 'chip-1',
    warnedAt: null,
    alertSentAt: null,
    expiryNoticeSentAt: null,
    createdAt: new Date('2026-12-19T14:00:00Z'),
    updatedAt: new Date('2026-12-19T14:00:00Z'),
    contact: makeContact(),
    ...partial,
  };
}

function makeLog(
  partial: Partial<ConversionDispatchLogRow> = {}
): ConversionDispatchLogRow {
  return {
    contactId: 'c-1',
    contactPhone: '5511999990001',
    hookSentAt: null,
    sentAt: new Date('2026-12-19T13:00:00Z'),
    hookRepliedAt: null,
    repliedAt: null,
    updatedAt: new Date('2026-12-19T13:00:00Z'),
    ...partial,
  };
}

describe('analytics periods', () => {
  it('faz parse seguro dos períodos suportados (1, 7, 30, 90, 365, all)', () => {
    expect(parseAnalyticsPeriod('1')).toBe('1');
    expect(parseAnalyticsPeriod('7')).toBe('7');
    expect(parseAnalyticsPeriod('30')).toBe('30');
    expect(parseAnalyticsPeriod('90')).toBe('90');
    expect(parseAnalyticsPeriod('365')).toBe('365');
    expect(parseAnalyticsPeriod('all')).toBe('all');
    expect(parseAnalyticsPeriod('invalid')).toBe('all');
    expect(parseAnalyticsPeriod(null)).toBe('all');
  });

  it('calcula início do dia em Brasília para "1" (Dia) e janelas de semana, mês, 90d e 1 ano', () => {
    // 2026-12-19 21:00 BRT = 2026-12-20 00:00 UTC
    const now = new Date('2026-12-20T00:00:00Z');
    expect(buildPeriodSinceDate('1', now)?.toISOString()).toBe(
      '2026-12-19T03:00:00.000Z'
    );
    expect(buildPeriodSinceDate('7', now)?.toISOString()).toBe(
      '2026-12-13T03:00:00.000Z'
    );
    expect(buildPeriodSinceDate('30', now)?.toISOString()).toBe(
      '2026-11-20T03:00:00.000Z'
    );
    expect(buildPeriodSinceDate('90', now)?.toISOString()).toBe(
      '2026-09-21T03:00:00.000Z'
    );
    expect(buildPeriodSinceDate('365', now)?.toISOString()).toBe(
      '2025-12-20T03:00:00.000Z'
    );
    expect(buildPeriodSinceDate('all', now)).toBeNull();
  });
});

describe('computeConversionMetrics', () => {
  it('conta respostas nos disparos, testes grátis gerados e pessoas que viraram clientes corretamente', () => {
    const now = new Date('2026-12-19T22:00:00Z');
    const sinceToday = buildPeriodSinceDate('1', now);

    const c1 = makeContact({
      id: 'c-1',
      phone: '5511999990001',
      tags: ['teste-gerado', 'assinante'],
      stageName: 'Assinou / Ganho',
    });
    const c2 = makeContact({
      id: 'c-2',
      phone: '5511999990002',
      tags: ['teste-gerado'],
      stageName: 'Teste Gerado',
    });
    const c3 = makeContact({
      id: 'c-3',
      phone: '5511999990003',
      tags: ['assinante'],
      stageName: 'Assinou / Ganho',
    });

    const subscriptions: ConversionSubscriptionRow[] = [
      // c-1 gerou teste hoje e virou cliente hoje
      makeSub({
        id: 'sub-1',
        contactId: 'c-1',
        phone: '5511999990001',
        status: 'active',
        username: 'teste0001',
        planName: '1 mês — 1 tela',
        createdAt: new Date('2026-12-19T14:00:00Z'),
        updatedAt: new Date('2026-12-19T18:00:00Z'),
        expiresAt: new Date('2027-01-20T02:59:59Z'),
        contact: c1,
      }),
      // c-2 gerou teste hoje (orgânico, sem disparo) e não assinou ainda
      makeSub({
        id: 'sub-2',
        contactId: 'c-2',
        phone: '5511999990002',
        status: 'trial',
        username: 'painel_joao',
        createdAt: new Date('2026-12-19T16:00:00Z'),
        updatedAt: new Date('2026-12-19T16:00:00Z'),
        contact: c2,
      }),
      // c-3 assinou direto hoje sem teste prévio (veio de disparo de ontem)
      makeSub({
        id: 'sub-3',
        contactId: 'c-3',
        phone: '5511999990003',
        status: 'active',
        username: 'cliente_0003',
        trialInstanceName: null,
        planName: '3 meses — 2 telas',
        createdAt: new Date('2026-12-19T19:00:00Z'),
        updatedAt: new Date('2026-12-19T19:00:00Z'),
        expiresAt: new Date('2027-03-20T02:59:59Z'),
        contact: c3,
      }),
      // c-4 recebeu aviso de vencimento hoje, mas pagou há 27 dias (não deve contar no filtro de Hoje)
      makeSub({
        id: 'sub-4',
        contactId: 'c-4',
        phone: '5511999990004',
        status: 'active',
        username: 'antigo4',
        trialInstanceName: null,
        planName: '1 mês — 1 tela',
        createdAt: new Date('2026-11-22T14:00:00Z'),
        updatedAt: new Date('2026-12-19T15:00:00Z'),
        warnedAt: new Date('2026-12-19T15:00:00Z'),
        expiresAt: new Date('2026-12-23T02:59:59Z'),
        contact: makeContact({
          id: 'c-4',
          phone: '5511999990004',
          tags: ['assinante'],
        }),
      }),
    ];

    const dispatchLogs: ConversionDispatchLogRow[] = [
      // c-1 respondeu à saudação e ao principal hoje
      makeLog({
        contactId: 'c-1',
        contactPhone: '5511999990001',
        hookSentAt: new Date('2026-12-19T13:00:00Z'),
        hookRepliedAt: new Date('2026-12-19T13:05:00Z'),
        sentAt: new Date('2026-12-19T13:06:00Z'),
        repliedAt: new Date('2026-12-19T13:15:00Z'),
      }),
      // c-5 respondeu só ao disparo hoje
      makeLog({
        contactId: 'c-5',
        contactPhone: '5511999990005',
        sentAt: new Date('2026-12-19T14:00:00Z'),
        repliedAt: new Date('2026-12-19T14:20:00Z'),
      }),
      // c-6 recebeu disparo hoje e não respondeu
      makeLog({
        contactId: 'c-6',
        contactPhone: '5511999990006',
        sentAt: new Date('2026-12-19T14:30:00Z'),
      }),
      // c-3 recebeu disparo ontem e respondeu ontem
      makeLog({
        contactId: 'c-3',
        contactPhone: '5511999990003',
        sentAt: new Date('2026-12-18T14:00:00Z'),
        repliedAt: new Date('2026-12-18T14:10:00Z'),
        updatedAt: new Date('2026-12-18T14:10:00Z'),
      }),
    ];

    const todayMetrics = computeConversionMetrics({
      subscriptions,
      contacts: [c1, c2, c3],
      dispatchLogs,
      sinceDate: sinceToday,
    });

    expect(todayMetrics.dispatchContactsReached).toBe(3);
    expect(todayMetrics.dispatchReplies).toBe(2);
    expect(todayMetrics.dispatchHookReplies).toBe(1);
    expect(todayMetrics.dispatchMainReplies).toBe(2);
    expect(todayMetrics.dispatchReplyRate).toBeCloseTo(2 / 3);

    expect(todayMetrics.trialsGenerated).toBe(2);
    expect(todayMetrics.trialsFromDispatches).toBe(1);

    expect(todayMetrics.clientsConverted).toBe(2); // c-1 e c-3 (não conta c-4 que só recebeu aviso hoje)
    expect(todayMetrics.clientsFromTrials).toBe(1); // apenas c-1 veio de teste
    expect(todayMetrics.clientsFromDispatches).toBe(2); // c-1 e c-3 vieram de disparos
    expect(todayMetrics.trialToClientRate).toBeCloseTo(0.5);

    const monthMetrics = computeConversionMetrics({
      subscriptions,
      contacts: [c1, c2, c3],
      dispatchLogs,
      sinceDate: buildPeriodSinceDate('30', now),
    });
    expect(monthMetrics.clientsConverted).toBe(3); // inclui c-4 nos últimos 30 dias
    expect(monthMetrics.dispatchReplies).toBe(3); // inclui c-3 de ontem
  });

  it('deduplica a mesma pessoa ao contar clientes e restringe por disparo quando filtrado por campanha', () => {
    const c1 = makeContact({
      id: 'c-1',
      phone: '5511999990001',
      tags: ['teste-gerado', 'assinante'],
    });
    const subscriptions: ConversionSubscriptionRow[] = [
      makeSub({
        id: 'sub-a',
        contactId: 'c-1',
        status: 'active',
        createdAt: new Date('2026-12-10T10:00:00Z'),
        updatedAt: new Date('2026-12-11T10:00:00Z'),
        contact: c1,
      }),
      makeSub({
        id: 'sub-b',
        contactId: null,
        phone: '11999990001', // mesmo telefone sem 55
        status: 'active',
        username: 'segundo_acesso',
        trialInstanceName: null,
        createdAt: new Date('2026-12-15T10:00:00Z'),
        updatedAt: new Date('2026-12-15T10:00:00Z'),
        contact: null,
      }),
      makeSub({
        id: 'sub-org',
        contactId: 'c-org',
        phone: '5511988887777',
        status: 'active',
        createdAt: new Date('2026-12-16T10:00:00Z'),
        updatedAt: new Date('2026-12-16T10:00:00Z'),
        contact: makeContact({
          id: 'c-org',
          phone: '5511988887777',
          tags: ['assinante'],
        }),
      }),
    ];

    const dispatchLogs: ConversionDispatchLogRow[] = [
      makeLog({
        contactId: 'c-1',
        contactPhone: '5511999990001',
        sentAt: new Date('2026-12-10T09:00:00Z'),
        repliedAt: new Date('2026-12-10T09:05:00Z'),
      }),
    ];

    const restricted = computeConversionMetrics({
      subscriptions,
      contacts: [c1],
      dispatchLogs,
      sinceDate: null,
      restrictToDispatches: true,
    });

    expect(restricted.clientsConverted).toBe(1);
    expect(restricted.trialsGenerated).toBe(1);
  });
});
