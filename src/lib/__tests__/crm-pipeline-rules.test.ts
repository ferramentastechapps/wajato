import { describe, it, expect } from 'vitest';
import {
  classifyContactFunnelRole,
  inferFunnelRoleFromStageName,
  shouldAdvanceStage,
} from '../crm-pipeline-rules';

const NOW = new Date('2026-12-18T18:00:00.000Z');

describe('crm-pipeline-rules', () => {
  it('infere corretamente o papel de cada estágio padrão e legado', () => {
    expect(inferFunnelRoleFromStageName('Novos Leads')).toBe('NEW_LEAD');
    expect(inferFunnelRoleFromStageName('Recebeu Mensagem')).toBe(
      'MESSAGE_SENT'
    );
    expect(inferFunnelRoleFromStageName('Primeiro Contato')).toBe(
      'MESSAGE_SENT'
    );
    expect(inferFunnelRoleFromStageName('Respondeu')).toBe('REPLIED');
    expect(inferFunnelRoleFromStageName('Teste Gerado')).toBe(
      'TRIAL_GENERATED'
    );
    expect(inferFunnelRoleFromStageName('Recuperação / Remarketing')).toBe(
      'RECOVERY_REMARKETING'
    );
    expect(inferFunnelRoleFromStageName('Assinou / Ganho')).toBe('SIGNED_UP');
    expect(inferFunnelRoleFromStageName('Fechado / Ganho')).toBe('SIGNED_UP');
    expect(inferFunnelRoleFromStageName('Perdido / Opt-out')).toBe('LOST');
  });

  it('avança fases na ordem correta e nunca regride quem já assinou', () => {
    expect(shouldAdvanceStage(null, 'MESSAGE_SENT')).toBe(true);
    expect(shouldAdvanceStage('NEW_LEAD', 'MESSAGE_SENT')).toBe(true);
    expect(shouldAdvanceStage('MESSAGE_SENT', 'REPLIED')).toBe(true);
    expect(shouldAdvanceStage('REPLIED', 'TRIAL_GENERATED')).toBe(true);
    expect(shouldAdvanceStage('TRIAL_GENERATED', 'RECOVERY_REMARKETING')).toBe(
      true
    );
    expect(shouldAdvanceStage('RECOVERY_REMARKETING', 'SIGNED_UP')).toBe(true);
    // Novo teste solicitado por quem estava em recuperação volta para Teste Gerado
    expect(shouldAdvanceStage('RECOVERY_REMARKETING', 'TRIAL_GENERATED')).toBe(
      true
    );

    // Não regride
    expect(shouldAdvanceStage('TRIAL_GENERATED', 'MESSAGE_SENT')).toBe(false);
    expect(shouldAdvanceStage('REPLIED', 'MESSAGE_SENT')).toBe(false);
    expect(shouldAdvanceStage('SIGNED_UP', 'RECOVERY_REMARKETING')).toBe(false);
    expect(shouldAdvanceStage('SIGNED_UP', 'TRIAL_GENERATED')).toBe(false);
  });

  it('classifica leads com base nos sinais reais (mensagem, resposta, teste, vencido, assinou, opt-out)', () => {
    expect(
      classifyContactFunnelRole({
        optOut: true,
        tags: [],
        notes: null,
        subscriptions: [],
        hasInboundReply: true,
        hasOutboundMessage: true,
        now: NOW,
      })
    ).toBe('LOST');

    expect(
      classifyContactFunnelRole({
        optOut: false,
        tags: ['teste-gerado'],
        notes: null,
        subscriptions: [
          {
            status: 'active',
            expiresAt: new Date(NOW.getTime() + 86400_000),
          },
        ],
        hasInboundReply: true,
        hasOutboundMessage: true,
        now: NOW,
      })
    ).toBe('SIGNED_UP');

    expect(
      classifyContactFunnelRole({
        optOut: false,
        tags: [],
        notes: null,
        subscriptions: [
          {
            status: 'active',
            expiresAt: new Date(NOW.getTime() - 86400_000),
          },
        ],
        hasInboundReply: true,
        hasOutboundMessage: true,
        now: NOW,
      })
    ).toBe('RECOVERY_REMARKETING');

    expect(
      classifyContactFunnelRole({
        optOut: false,
        tags: [],
        notes: null,
        subscriptions: [
          {
            status: 'trial',
            expiresAt: new Date(NOW.getTime() + 3600_000),
          },
        ],
        hasInboundReply: true,
        hasOutboundMessage: true,
        now: NOW,
      })
    ).toBe('TRIAL_GENERATED');

    expect(
      classifyContactFunnelRole({
        optOut: false,
        tags: [],
        notes: null,
        subscriptions: [
          {
            status: 'trial',
            expiresAt: new Date(NOW.getTime() - 3600_000),
          },
        ],
        hasInboundReply: true,
        hasOutboundMessage: true,
        now: NOW,
      })
    ).toBe('RECOVERY_REMARKETING');

    // Caso do screenshot do usuário: tag teste-gerado + Login Painel Plus na nota
    expect(
      classifyContactFunnelRole({
        optOut: false,
        tags: ['teste-gerado', 'app-zuxo'],
        notes: 'Login Painel Plus: 878298354',
        updatedAt: new Date(NOW.getTime() - 600_000),
        subscriptions: [],
        hasInboundReply: true,
        hasOutboundMessage: true,
        now: NOW,
      })
    ).toBe('TRIAL_GENERATED');

    expect(
      classifyContactFunnelRole({
        optOut: false,
        tags: [],
        notes: null,
        subscriptions: [],
        hasInboundReply: true,
        hasOutboundMessage: true,
        now: NOW,
      })
    ).toBe('REPLIED');

    expect(
      classifyContactFunnelRole({
        optOut: false,
        tags: [],
        notes: null,
        subscriptions: [],
        hasInboundReply: false,
        hasOutboundMessage: true,
        now: NOW,
      })
    ).toBe('MESSAGE_SENT');

    expect(
      classifyContactFunnelRole({
        optOut: false,
        tags: [],
        notes: null,
        subscriptions: [],
        hasInboundReply: false,
        hasOutboundMessage: false,
        now: NOW,
      })
    ).toBe('NEW_LEAD');
  });
});
