import { describe, expect, it } from 'vitest';
import {
  buildInstanceAlertDiagnostics,
  type BuildDiagnosticsInput,
} from '../alert-diagnostics';

function makeInput(
  overrides: Partial<BuildDiagnosticsInput> = {}
): BuildDiagnosticsInput {
  return {
    instance: {
      name: 'alan',
      profileName: 'alan',
      phone: '5516999990001',
      status: 'CONNECTED',
      healthScore: 100,
      proxy: 'http://user:pass@1.2.3.4:8080',
      dailyMsgCount: 12,
      dailyLimitToday: 200,
      hourlyMsgCount: 3,
      unrepliedMsgCount: 0,
      maxUnrepliedLimit: 5,
      unrepliedBlockEnabled: true,
      warmupStage: 'MATURED',
      updatedAt: new Date('2026-12-22T15:00:00.000Z'),
      ...overrides.instance,
    },
    unrepliedPausedAt: null,
    healthEvents: [],
    failedMessageLogs: [],
    outboundMessageLogs: [],
    warmupLogs: [],
    warmupPoolLogs: [],
    lastInboundChatAt: null,
    warmupCampaigns: [],
    warmupPools: [],
    ...overrides,
  };
}

describe('buildInstanceAlertDiagnostics', () => {
  it('usa horário exato do Redis quando o chip está pausado por falta de resposta', () => {
    const exactIso = '2026-12-22T14:32:10.000Z';
    const result = buildInstanceAlertDiagnostics(
      makeInput({
        instance: {
          name: 'alan',
          profileName: 'alan',
          phone: '5516999990001',
          status: 'CONNECTED',
          healthScore: 100,
          proxy: null,
          dailyMsgCount: 5,
          dailyLimitToday: 200,
          hourlyMsgCount: 2,
          unrepliedMsgCount: 5,
          maxUnrepliedLimit: 5,
          unrepliedBlockEnabled: true,
          warmupStage: 'MATURED',
          updatedAt: new Date('2026-12-22T16:00:00.000Z'),
        },
        unrepliedPausedAt: exactIso,
        lastInboundChatAt: new Date('2026-12-22T12:10:00.000Z'),
      })
    );

    expect(result.pauseDetails.isPaused).toBe(true);
    expect(result.pauseDetails.pausedAt).toBe(exactIso);
    expect(result.pauseDetails.pausedAtSource).toBe('EXACT');
    expect(result.pauseDetails.lastInboundAt).toBe('2026-12-22T12:10:00.000Z');
  });

  it('estima horário da pausa pelo último disparo outbound quando Redis não tem registro', () => {
    const lastSend = new Date('2026-12-22T13:45:00.000Z');
    const result = buildInstanceAlertDiagnostics(
      makeInput({
        instance: {
          name: 'bruna',
          profileName: 'bruna',
          phone: '5516999990002',
          status: 'CONNECTED',
          healthScore: 100,
          proxy: null,
          dailyMsgCount: 8,
          dailyLimitToday: 200,
          hourlyMsgCount: 4,
          unrepliedMsgCount: 8,
          maxUnrepliedLimit: 5,
          unrepliedBlockEnabled: true,
          warmupStage: 'MATURED',
          updatedAt: new Date('2026-12-22T16:00:00.000Z'),
        },
        outboundMessageLogs: [
          {
            instanceName: 'bruna',
            hookInstanceName: null,
            sentAt: lastSend,
            hookSentAt: null,
            repliedAt: null,
            hookRepliedAt: null,
            updatedAt: lastSend,
            status: 'SENT',
            contact: { phone: '5511999998888', name: 'Cliente' },
          },
        ],
      })
    );

    expect(result.pauseDetails.isPaused).toBe(true);
    expect(result.pauseDetails.pausedAt).toBe(lastSend.toISOString());
    expect(result.pauseDetails.pausedAtSource).toBe('ESTIMATED_LAST_SEND');
    expect(result.pauseDetails.recentOutbound).toHaveLength(1);
    expect(result.pauseDetails.recentOutbound[0].channel).toBe('Campanha');
  });

  it('resume causas da saúde degradada a partir de eventos recentes e falhas históricas', () => {
    const result = buildInstanceAlertDiagnostics(
      makeInput({
        instance: {
          name: 'michelle',
          profileName: 'michelle',
          phone: '5516999990003',
          status: 'CONNECTED',
          healthScore: 52,
          proxy: null,
          dailyMsgCount: 10,
          dailyLimitToday: 200,
          hourlyMsgCount: 1,
          unrepliedMsgCount: 0,
          maxUnrepliedLimit: 5,
          unrepliedBlockEnabled: true,
          warmupStage: 'EXPANSION',
          updatedAt: new Date('2026-12-22T15:00:00.000Z'),
        },
        healthEvents: [
          {
            id: 'e1',
            type: 'FAILURE',
            reason: 'Timeout ao enviar mensagem',
            delta: -3,
            previousScore: 55,
            newScore: 52,
            timestamp: '2026-12-22T14:50:00.000Z',
            category: 'SEND_ERROR',
          },
          {
            id: 'e2',
            type: 'FAILURE',
            reason: 'connection closed',
            delta: -1,
            previousScore: 56,
            newScore: 55,
            timestamp: '2026-12-22T14:40:00.000Z',
            category: 'TRANSIENT',
          },
        ],
        failedMessageLogs: [
          {
            id: 'm1',
            error: 'Número não existe no WhatsApp',
            sentAt: null,
            hookSentAt: null,
            updatedAt: new Date('2026-12-22T14:20:00.000Z'),
            contact: { phone: '5511977776666', name: 'Teste' },
            campaign: { name: 'Promo Dezembro' },
          },
        ],
      })
    );

    expect(result.healthDetails.statusLabel).toBe('Degradada');
    expect(result.healthDetails.pointsLost).toBe(48);
    expect(result.healthDetails.events).toHaveLength(2);
    expect(result.healthDetails.historicalFailures).toHaveLength(1);
    expect(result.healthDetails.summaryReason).toContain('Saúde em 52%');
    expect(result.healthDetails.summaryReason).toContain('1 erro(s) de envio');
    expect(result.healthDetails.summaryReason).toContain(
      '1 instabilidade(s) de conexão'
    );
  });

  it('resolve horário da pausa por limite diário de campanha usando Redis ou fallback de campanha', () => {
    const exactIso = '2026-12-24T22:31:00.000Z';
    const exactResult = buildInstanceAlertDiagnostics(
      makeInput({
        instance: {
          name: 'caio',
          profileName: 'caio',
          phone: '5516982101623',
          status: 'CONNECTED',
          healthScore: 100,
          proxy: 'http://sv2.allanproxys.com:10013',
          dailyMsgCount: 82,
          dailyLimitToday: 198,
          campaignDailyMsgCount: 33,
          campaignDailyLimit: 33,
          hourlyMsgCount: 14,
          unrepliedMsgCount: 0,
          maxUnrepliedLimit: 12,
          unrepliedBlockEnabled: true,
          warmupStage: 'FOUNDATION',
          updatedAt: new Date('2026-12-24T22:35:00.000Z'),
        },
        dailyLimitPausedAt: exactIso,
      })
    );

    expect(exactResult.dailyLimitDetails).toEqual({
      isPaused: true,
      pausedAt: exactIso,
      pausedAtSource: 'EXACT',
      campaignReached: true,
      totalReached: false,
    });

    const lastCampaignSend = new Date('2026-12-24T22:20:00.000Z');
    const estimatedResult = buildInstanceAlertDiagnostics(
      makeInput({
        instance: {
          name: 'caio',
          profileName: 'caio',
          phone: '5516982101623',
          status: 'CONNECTED',
          healthScore: 100,
          proxy: 'http://sv2.allanproxys.com:10013',
          dailyMsgCount: 82,
          dailyLimitToday: 198,
          campaignDailyMsgCount: 33,
          campaignDailyLimit: 33,
          hourlyMsgCount: 14,
          unrepliedMsgCount: 0,
          maxUnrepliedLimit: 12,
          unrepliedBlockEnabled: true,
          warmupStage: 'FOUNDATION',
          updatedAt: new Date('2026-12-24T22:35:00.000Z'),
        },
        outboundMessageLogs: [
          {
            instanceName: 'caio',
            hookInstanceName: null,
            sentAt: lastCampaignSend,
            hookSentAt: null,
            repliedAt: null,
            hookRepliedAt: null,
            updatedAt: lastCampaignSend,
            status: 'SENT',
            contact: { phone: '5511999998888', name: 'Lead' },
          },
        ],
      })
    );

    expect(estimatedResult.dailyLimitDetails).toEqual({
      isPaused: true,
      pausedAt: lastCampaignSend.toISOString(),
      pausedAtSource: 'ESTIMATED_LAST_SEND',
      campaignReached: true,
      totalReached: false,
    });
  });
});
