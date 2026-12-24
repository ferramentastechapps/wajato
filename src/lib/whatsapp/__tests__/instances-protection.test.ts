import { describe, expect, it } from 'vitest';
import {
  buildProtectionSummary,
  computeWarmupProgress,
  countDistinctWarmupContacts,
} from '../instances-protection';

describe('instances-protection warmup stages', () => {
  it('mantém em FOUNDATION abaixo de 50% de progresso', () => {
    const res = computeWarmupProgress(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 10,
          totalDays: 30,
          heatScore: 53,
          status: 'RUNNING',
        },
      ],
      [],
      { instanceName: 'chip1', dbWarmupStage: 'FOUNDATION' }
    );

    expect(res.warmupProgress).toBe(33);
    expect(res.warmupStage).toBe('FOUNDATION');
    expect(res.isMatured).toBe(false);
    expect(res.activeWarmupType).toBe('SINGLE');
  });

  it('promove para EXPANSION quando atinge 70% de aquecimento', () => {
    const res = computeWarmupProgress(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 21,
          totalDays: 30,
          heatScore: 79,
          status: 'RUNNING',
        },
      ],
      [],
      { instanceName: 'chip1', dbWarmupStage: 'FOUNDATION' }
    );

    expect(res.warmupProgress).toBe(70);
    expect(res.warmupStage).toBe('EXPANSION');
    expect(res.isMatured).toBe(false);
    expect(res.activeWarmupType).toBe('SINGLE');
  });

  it('mantém em EXPANSION ao completar 100% com apenas 1 contato', () => {
    const res = computeWarmupProgress(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 30,
          totalDays: 30,
          heatScore: 100,
          status: 'RUNNING',
          continuousMode: true,
        },
      ],
      [],
      { instanceName: 'chip1', dbWarmupStage: 'FOUNDATION' }
    );

    expect(res.warmupProgress).toBe(100);
    expect(res.distinctContacts).toBe(1);
    expect(res.warmupStage).toBe('EXPANSION');
    expect(res.isMatured).toBe(false);
    expect(res.activeWarmupType).toBe('SINGLE');
  });

  it('promove para MATURED ao completar 100% com 2 ou mais contatos ou pool concluído', () => {
    const twoContacts = computeWarmupProgress(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 30,
          totalDays: 30,
          heatScore: 100,
          status: 'COMPLETED',
        },
        {
          id: 'c2',
          sourceInstance: 'chip1',
          targetPhone: '5511988882222',
          currentDay: 5,
          totalDays: 30,
          heatScore: 42,
          status: 'RUNNING',
        },
      ],
      [],
      { instanceName: 'chip1', dbWarmupStage: 'EXPANSION' }
    );

    expect(twoContacts.warmupStage).toBe('MATURED');
    expect(twoContacts.isMatured).toBe(true);
    expect(twoContacts.activeWarmupType).toBe('MATURED');

    const poolAt70 = computeWarmupProgress(
      [],
      [
        {
          id: 'p1',
          instanceNames: ['chip1', 'chip2', 'chip3'],
          currentDay: 21,
          totalDays: 30,
          heatScore: 79,
          status: 'RUNNING',
        },
      ],
      { instanceName: 'chip1', dbWarmupStage: 'FOUNDATION' }
    );

    expect(poolAt70.warmupProgress).toBe(70);
    expect(poolAt70.warmupStage).toBe('EXPANSION');
    expect(poolAt70.isMatured).toBe(false);
    expect(poolAt70.activeWarmupType).toBe('POOL');
  });

  it('conta contatos distintos sem duplicar parceiros bidirecionais', () => {
    const count = countDistinctWarmupContacts(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetInstance: 'chip2',
          targetPhone: '5511988882222',
          currentDay: 10,
          totalDays: 30,
          heatScore: 50,
          status: 'RUNNING',
        },
        {
          id: 'c2',
          sourceInstance: 'chip2',
          targetInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 10,
          totalDays: 30,
          heatScore: 50,
          status: 'RUNNING',
        },
        {
          id: 'c3',
          sourceInstance: 'chip3',
          targetInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 10,
          totalDays: 30,
          heatScore: 50,
          status: 'RUNNING',
        },
      ],
      [],
      'chip1'
    );

    expect(count).toBe(2);
  });

  it('gera alertas tipados para pausa por falta de resposta, saúde degradada e chip frio', () => {
    const summary = buildProtectionSummary({
      proxy: 'http://127.0.0.1:8080',
      healthScore: 52,
      unrepliedBlockEnabled: true,
      unrepliedMsgCount: 5,
      maxUnrepliedLimit: 5,
      status: 'CONNECTED',
      dailyMsgCount: 10,
      hourlyMsgCount: 2,
      warmup: {
        warmupProgress: 0,
        heatScore: 10,
        activeWarmupType: 'NONE',
        warmupCampaignId: null,
        warmupPoolId: null,
        isMatured: false,
        warmupStage: 'FOUNDATION',
        distinctContacts: 0,
      },
    });

    expect(summary.protectionScore).toBe(0);
    expect(summary.alerts.map((a) => a.type)).toEqual([
      'UNREPLIED_BLOCK',
      'HEALTH_DEGRADED',
      'COLD_CHIP',
    ]);
  });

  it('gera alerta crítico DAILY_LIMIT_REACHED com horário da pausa quando atinge limite diário de campanha', () => {
    const pausedAt = '2026-12-24T22:31:00.000Z';
    const summary = buildProtectionSummary({
      proxy: 'http://127.0.0.1:8080',
      healthScore: 100,
      unrepliedBlockEnabled: true,
      unrepliedMsgCount: 0,
      maxUnrepliedLimit: 12,
      status: 'CONNECTED',
      dailyMsgCount: 82,
      dailyLimitToday: 198,
      campaignDailyMsgCount: 33,
      campaignDailyLimit: 33,
      hourlyMsgCount: 14,
      dailyLimitPausedAt: pausedAt,
      warmup: {
        warmupProgress: 43,
        heatScore: 80,
        activeWarmupType: 'SINGLE',
        warmupCampaignId: 'wc-1',
        warmupPoolId: null,
        isMatured: false,
        warmupStage: 'FOUNDATION',
        distinctContacts: 2,
      },
    });

    expect(summary.alerts).toHaveLength(1);
    expect(summary.alerts[0]).toMatchObject({
      type: 'DAILY_LIMIT_REACHED',
      severity: 'HIGH',
      pausedAt,
      triggeredAt: pausedAt,
    });
    expect(summary.alerts[0].message).toContain('33/33');
  });

  it('gera alerta DAILY_LIMIT_REACHED quando atinge limite diário total sem duplicar DAILY_LIMIT_NEAR', () => {
    const pausedAt = '2026-12-24T21:15:00.000Z';
    const summary = buildProtectionSummary({
      proxy: 'http://127.0.0.1:8080',
      healthScore: 100,
      unrepliedBlockEnabled: true,
      unrepliedMsgCount: 0,
      maxUnrepliedLimit: 12,
      status: 'CONNECTED',
      dailyMsgCount: 198,
      dailyLimitToday: 198,
      campaignDailyMsgCount: 20,
      campaignDailyLimit: 100,
      hourlyMsgCount: 10,
      dailyLimitPausedAt: pausedAt,
      warmup: {
        warmupProgress: 100,
        heatScore: 100,
        activeWarmupType: 'MATURED',
        warmupCampaignId: null,
        warmupPoolId: null,
        isMatured: true,
        warmupStage: 'MATURED',
        distinctContacts: 5,
      },
    });

    expect(summary.alerts.map((a) => a.type)).toEqual(['DAILY_LIMIT_REACHED']);
    expect(summary.alerts[0].pausedAt).toBe(pausedAt);
  });
});
