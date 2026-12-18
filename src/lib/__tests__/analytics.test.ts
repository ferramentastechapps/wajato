import { describe, it, expect } from 'vitest';
import {
  computeCompleteAnalytics,
  resolveCanonicalHook,
  UNKNOWN_CHIP_LABEL,
  type AnalyticsChipMeta,
  type AnalyticsLogInput,
  type AnalyticsTemplateMeta,
} from '../analytics';
import type { InboundMessageRow } from '../variant-replies';

function makeTemplate(
  partial: Partial<AnalyticsTemplateMeta> = {}
): AnalyticsTemplateMeta {
  return {
    id: 'tmpl-1',
    name: 'Template IPTV',
    body: 'Conheça o Zuxo Player! Responda QUERO.',
    imageUrl: null,
    enableHook: true,
    hookMessage: 'Olá {{nome}}, tudo bem? Você assiste filmes e séries?',
    hookVariants: [
      'Oi {{nome}}, como vai? Posso te mandar uma novidade de streaming?',
    ],
    hookMode: 'ON_REPLY',
    hookDelay: 15,
    bodyVariants: ['Versão B do Zuxo Player!'],
    ...partial,
  };
}

function makeChip(partial: Partial<AnalyticsChipMeta> = {}): AnalyticsChipMeta {
  return {
    name: 'chip-alpha',
    profileName: 'Alpha Atendimento',
    phone: '5511999990001',
    status: 'CONNECTED',
    healthScore: 95,
    warmupStage: 'MATURE',
    allowCampaigns: true,
    isOfficial: false,
    dailyMsgCount: 12,
    dailyLimitToday: 200,
    maxDailyLimit: 200,
    unrepliedMsgCount: 1,
    maxUnrepliedLimit: 20,
    ...partial,
  };
}

function makeLog(partial: Partial<AnalyticsLogInput> = {}): AnalyticsLogInput {
  return {
    id: 'log-1',
    campaignId: 'camp-1',
    campaignName: 'Campanha 1',
    templateId: 'tmpl-1',
    templateName: 'Template IPTV',
    status: 'SENT',
    hookStatus: null,
    hookSentAt: null,
    hookRepliedAt: null,
    sentAt: new Date('2026-12-17T15:00:00Z'),
    deliveredAt: null,
    readAt: null,
    repliedAt: null,
    variantIndex: 0,
    variantText: 'Conheça o Zuxo Player! Responda QUERO.',
    instanceName: 'chip-alpha',
    hookInstanceName: null,
    hookVariantIndex: null,
    hookVariantText: null,
    contactName: 'Maria',
    contactPhone: '5511988887777',
    contactOptOut: false,
    ...partial,
  };
}

describe('resolveCanonicalHook', () => {
  const tmpl = makeTemplate();

  it('identifica exatamente a Mensagem Curta Principal (Saudação Base)', () => {
    const res = resolveCanonicalHook(
      'Olá {{nome}}, tudo bem? Você assiste filmes e séries?',
      null,
      tmpl
    );
    expect(res.role).toBe('BASE');
    expect(res.optionLabel).toBe('Saudação Base (Principal)');
  });

  it('reconcilia texto histórico com {{nome}} já substituído para Saudação Base', () => {
    const res = resolveCanonicalHook(
      'Olá João Carlos, tudo bem? Você assiste filmes e séries?',
      null,
      tmpl
    );
    expect(res.role).toBe('BASE');
    expect(res.hookText).toBe(tmpl.hookMessage);
  });

  it('reconcilia texto histórico com {{nome}} substituído para variação #2', () => {
    const res = resolveCanonicalHook(
      'Oi Ana, como vai? Posso te mandar uma novidade de streaming?',
      null,
      tmpl
    );
    expect(res.role).toBe('VARIANT');
    expect(res.optionLabel).toBe('Variação #2');
    expect(res.hookText).toBe(tmpl.hookVariants[0]);
  });

  it('classifica texto editado/antigo como CUSTOM quando não casa com o template atual', () => {
    const res = resolveCanonicalHook('Oi, tudo certo por aí?', null, tmpl);
    expect(res.role).toBe('CUSTOM');
    expect(res.hookText).toBe('Oi, tudo certo por aí?');
  });
});

describe('computeCompleteAnalytics', () => {
  it('calcula funil completo de Saudação Base (2 etapas), templates, chips e respostas reais', () => {
    const tmpl1 = makeTemplate();
    const tmpl2 = makeTemplate({
      id: 'tmpl-2',
      name: 'Template Direto',
      enableHook: false,
      hookMessage: null,
      hookVariants: [],
      body: 'Oferta direta Zuxo!',
    });

    const chipAlpha = makeChip({ name: 'chip-alpha', profileName: 'Alpha' });
    const chipBeta = makeChip({ name: 'chip-beta', profileName: 'Beta' });

    const logs: AnalyticsLogInput[] = [
      // Contato 1: recebeu Saudação Base no Alpha, respondeu ao gancho em 5 min, recebeu principal e respondeu em 10 min
      makeLog({
        id: 'l1',
        contactPhone: '5511911111111',
        contactName: 'Carlos',
        hookStatus: 'REPLIED',
        hookSentAt: new Date('2026-12-17T14:00:00Z'),
        hookRepliedAt: new Date('2026-12-17T14:05:00Z'),
        hookInstanceName: 'chip-alpha',
        hookVariantText: 'Olá Carlos, tudo bem? Você assiste filmes e séries?',
        sentAt: new Date('2026-12-17T14:05:05Z'),
        deliveredAt: new Date('2026-12-17T14:05:10Z'),
        readAt: new Date('2026-12-17T14:06:00Z'),
        repliedAt: new Date('2026-12-17T14:15:05Z'),
        status: 'READ',
        instanceName: 'chip-alpha',
      }),
      // Contato 2: recebeu Variação #2 no Beta, respondeu ao gancho, ainda não respondeu o principal
      makeLog({
        id: 'l2',
        contactPhone: '5511922222222',
        contactName: 'Julia',
        hookStatus: 'REPLIED',
        hookSentAt: new Date('2026-12-17T15:00:00Z'),
        hookRepliedAt: new Date('2026-12-17T15:02:00Z'),
        hookInstanceName: 'chip-beta',
        hookVariantIndex: 1,
        hookVariantText: tmpl1.hookVariants[0],
        sentAt: new Date('2026-12-17T15:02:05Z'),
        repliedAt: null,
        status: 'DELIVERED',
        deliveredAt: new Date('2026-12-17T15:02:10Z'),
        instanceName: 'chip-beta',
      }),
      // Contato 3: recebeu Saudação Base no Alpha, não respondeu
      makeLog({
        id: 'l3',
        contactPhone: '5511933333333',
        contactName: 'Pedro',
        hookStatus: 'SENT',
        hookSentAt: new Date('2026-12-17T16:00:00Z'),
        hookRepliedAt: null,
        hookInstanceName: 'chip-alpha',
        hookVariantIndex: 0,
        hookVariantText: tmpl1.hookMessage,
        sentAt: null,
        repliedAt: null,
        status: 'PENDING',
        instanceName: null,
      }),
      // Contato 4: disparo direto no Template 2 via Beta, sem resposta e pediu opt-out
      makeLog({
        id: 'l4',
        campaignId: 'camp-2',
        campaignName: 'Campanha Direta',
        templateId: 'tmpl-2',
        templateName: 'Template Direto',
        contactPhone: '5511944444444',
        contactName: 'Marcos',
        variantText: 'Oferta direta Zuxo!',
        sentAt: new Date('2026-12-17T17:00:00Z'),
        status: 'SENT',
        instanceName: 'chip-beta',
        contactOptOut: true,
      }),
    ];

    const inboundMessages: InboundMessageRow[] = [
      {
        phone: '5511911111111',
        remoteJid: '5511911111111@s.whatsapp.net',
        body: 'Sim, assisto bastante!',
        timestamp: Math.floor(
          new Date('2026-12-17T14:04:58Z').getTime() / 1000
        ),
      },
      {
        phone: '5511911111111',
        remoteJid: '5511911111111@s.whatsapp.net',
        body: 'QUERO testar sim',
        timestamp: Math.floor(
          new Date('2026-12-17T14:15:02Z').getTime() / 1000
        ),
      },
      {
        phone: '5511922222222',
        remoteJid: '5511922222222@s.whatsapp.net',
        body: 'Pode mandar sim',
        timestamp: Math.floor(
          new Date('2026-12-17T15:01:58Z').getTime() / 1000
        ),
      },
    ];

    const result = computeCompleteAnalytics({
      logs,
      templatesMeta: [tmpl1, tmpl2],
      chipsMeta: [chipAlpha, chipBeta],
      inboundMessages,
    });

    // Overview
    expect(result.overview.contactsReached).toBe(4);
    expect(result.overview.hookSent).toBe(3);
    expect(result.overview.mainSent).toBe(3);
    expect(result.overview.hookReplies).toBe(2);
    expect(result.overview.mainReplies).toBe(1);
    expect(result.overview.totalReplies).toBe(2); // Carlos + Julia (sem dupla contagem!)
    expect(result.overview.fullFunnelReplies).toBe(1);
    expect(result.overview.optOuts).toBe(1);
    expect(result.overview.bestTemplate?.id).toBe('tmpl-1');

    // Saudação Summary
    expect(result.saudacaoSummary.totalHooksSent).toBe(3);
    expect(result.saudacaoSummary.hookReplies).toBe(2);
    expect(result.saudacaoSummary.hookReplyRate).toBeCloseTo(2 / 3);
    expect(result.saudacaoSummary.baseStats.sent).toBe(2);
    expect(result.saudacaoSummary.baseStats.replies).toBe(1);
    expect(result.saudacaoSummary.variantsStats.sent).toBe(1);
    expect(result.saudacaoSummary.variantsStats.replies).toBe(1);
    expect(result.saudacaoSummary.avgHookResponseSec).toBe(210); // avg(300, 120)

    // Hook variants detail & reply texts
    const baseHookItem = result.hookVariants.find((h) => h.role === 'BASE');
    expect(baseHookItem).toBeDefined();
    expect(baseHookItem?.sent).toBe(2);
    expect(baseHookItem?.hookReplies).toBe(1);
    expect(baseHookItem?.mainRepliesAfterHook).toBe(1);
    expect(baseHookItem?.replyDetails[0].text).toBe('Sim, assisto bastante!');

    const varHookItem = result.hookVariants.find((h) => h.role === 'VARIANT');
    expect(varHookItem).toBeDefined();
    expect(varHookItem?.hookReplyRate).toBe(1);
    expect(varHookItem?.replyDetails[0].text).toBe('Pode mandar sim');

    // Hook vs Direct
    expect(result.hookVsDirect.withHook.anyReplyRate).toBeCloseTo(2 / 3);
    expect(result.hookVsDirect.direct.mainReplyRate).toBe(0);
    expect(result.hookVsDirect.direct.optOutRate).toBe(1);

    // Templates
    expect(result.templates).toHaveLength(2);
    expect(result.templates[0].templateId).toBe('tmpl-1');
    expect(result.templates[0].variants[0].replyDetails[0].text).toBe(
      'QUERO testar sim'
    );

    // Chips: Alpha teve 2 contatos (1 resposta = 50%), Beta teve 2 contatos (1 resposta = 50%)
    const alpha = result.chips.find((c) => c.chipName === 'chip-alpha');
    const beta = result.chips.find((c) => c.chipName === 'chip-beta');
    expect(alpha?.contactsReached).toBe(2);
    expect(alpha?.totalReplies).toBe(1);
    expect(alpha?.hookSent).toBe(2);
    expect(alpha?.mainSent).toBe(1);
    expect(beta?.contactsReached).toBe(2);
    expect(beta?.totalReplies).toBe(1);
    expect(beta?.optOuts).toBe(1);

    // Matrix
    expect(result.chipTemplateMatrix.length).toBeGreaterThanOrEqual(2);
  });

  it('agrupa envios antigos sem chip em Não identificado (legado)', () => {
    const result = computeCompleteAnalytics({
      logs: [
        makeLog({
          instanceName: null,
          hookInstanceName: null,
          repliedAt: new Date('2026-12-17T15:10:00Z'),
        }),
      ],
      templatesMeta: [makeTemplate()],
      chipsMeta: [makeChip()],
      inboundMessages: [],
    });

    const unknownChip = result.chips.find(
      (c) => c.chipName === UNKNOWN_CHIP_LABEL
    );
    expect(unknownChip).toBeDefined();
    expect(unknownChip?.isLegacyUnknown).toBe(true);
    expect(unknownChip?.totalReplies).toBe(1);
    expect(result.overview.bestChip).toBeNull();
  });
});
