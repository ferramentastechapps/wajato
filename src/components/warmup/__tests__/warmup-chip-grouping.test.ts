import { describe, expect, it } from 'vitest';
import {
  buildChipGroupSummary,
  computeChipStageMetrics,
} from '../warmup-chip-grouping';
import type { WarmupCampaign, WhatsAppInst } from '../warmup-page-types';

const INSTANCES: WhatsAppInst[] = [
  {
    name: 'alanjota',
    status: 'CONNECTED',
    phone: '5511999991111',
    dailyMsgCount: 7,
    maxDailyLimit: 200,
    dailyLimitToday: 201,
    warmupStage: 'FOUNDATION',
  },
  {
    name: 'marcelo',
    status: 'CONNECTED',
    phone: '5511988882222',
  },
  {
    name: 'carlos',
    status: 'CONNECTED',
    phone: '5511977773333',
  },
  {
    name: 'offlineChip',
    status: 'DISCONNECTED',
    phone: '5511966664444',
  },
];

function makeCampaign(
  overrides: Partial<WarmupCampaign> &
    Pick<WarmupCampaign, 'id' | 'sourceInstance' | 'targetPhone'>
): WarmupCampaign {
  return {
    status: 'RUNNING',
    currentDay: 5,
    totalDays: 30,
    msgsSentToday: 4,
    targetMsgsToday: 10,
    heatScore: 50,
    startHour: 8,
    endHour: 22,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('buildChipGroupSummary', () => {
  it('inclui conversas iniciadas por outros chips conectados em aquecimento e ignora offline/encerradas', () => {
    const own = makeCampaign({
      id: 'c-own',
      name: 'Aan jota e marcelo amigos',
      sourceInstance: 'alanjota',
      targetInstance: 'marcelo',
      targetPhone: '5511988882222',
      msgsSentToday: 7,
    });

    const incomingByPhone = makeCampaign({
      id: 'c-carlos',
      name: 'carlos e alan',
      sourceInstance: 'carlos',
      // Sem 9º dígito para validar casamento flexível
      targetPhone: '551199991111',
      status: 'PAUSED',
      msgsSentToday: 5,
    });

    const incomingStopped = makeCampaign({
      id: 'c-stopped',
      name: 'carlos encerrado',
      sourceInstance: 'carlos',
      targetInstance: 'alanjota',
      targetPhone: '5511999991111',
      status: 'STOPPED',
    });

    const incomingOffline = makeCampaign({
      id: 'c-offline',
      name: 'offline e alan',
      sourceInstance: 'offlineChip',
      targetInstance: 'alanjota',
      targetPhone: '5511999991111',
      status: 'RUNNING',
    });

    const allCampaigns = [
      own,
      incomingByPhone,
      incomingStopped,
      incomingOffline,
    ];

    const summary = buildChipGroupSummary({
      instanceName: 'alanjota',
      ownCampaigns: [own],
      allCampaigns,
      instances: INSTANCES,
    });

    expect(summary.rows).toHaveLength(2);
    expect(summary.rows[0]).toMatchObject({
      role: 'OWNER',
      partnerChipNames: ['marcelo'],
      isBaseContact: true,
    });
    expect(summary.rows[1]).toMatchObject({
      role: 'PARTNER',
      partnerChipNames: ['carlos'],
      isBaseContact: false,
    });
    expect(summary.connectedPartnerChips).toEqual(['carlos', 'marcelo']);
    expect(summary.ownCount).toBe(1);
    expect(summary.partnerCount).toBe(1);
    expect(summary.runningCount).toBe(1);
    expect(summary.pausedCount).toBe(1);
  });

  it('não inclui conversas de parceiros quando o próprio chip está desconectado', () => {
    const incomingToOffline = makeCampaign({
      id: 'c1',
      sourceInstance: 'alanjota',
      targetInstance: 'offlineChip',
      targetPhone: '5511966664444',
      status: 'RUNNING',
    });

    const summary = buildChipGroupSummary({
      instanceName: 'offlineChip',
      ownCampaigns: [],
      allCampaigns: [incomingToOffline],
      instances: INSTANCES,
    });

    expect(summary.rows).toHaveLength(0);
    expect(summary.connectedPartnerChips).toEqual([]);
  });

  it('calcula métricas diárias usando apenas campanhas próprias para não duplicar mensagens', () => {
    const own = makeCampaign({
      id: 'c-own',
      sourceInstance: 'alanjota',
      targetPhone: '5511988882222',
      msgsSentToday: 7,
      heatScore: 71,
    });

    const metrics = computeChipStageMetrics([own], INSTANCES[0]);
    expect(metrics.chipTotalMsgsToday).toBe(7);
    expect(metrics.dailyLimitToday).toBe(201);
    expect(metrics.coldRemaining).toBe(194);
    expect(metrics.realChipHeat).toBe(71);
    expect(metrics.currentStage).toBe('FOUNDATION');
  });

  it('promove chip com 70% de progresso para Fase 2: Expansão e conta múltiplos telefones', () => {
    const at70 = makeCampaign({
      id: 'c-70',
      sourceInstance: 'alanjota',
      targetPhone: '5511988882222',
      targetPhones: '5511988882222,5511977773333',
      currentDay: 21,
      totalDays: 30,
      heatScore: 79,
    });

    const metrics = computeChipStageMetrics([at70], INSTANCES[0]);
    expect(metrics.currentStage).toBe('EXPANSION');
    expect(metrics.distinctContacts).toBe(2);
    expect(metrics.realChipHeat).toBe(83);
  });
});
