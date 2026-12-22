import { describe, expect, it } from 'vitest';
import { buildChipGroupSummary } from '../warmup-chip-grouping';
import { sortChipGroups, type ChipGroupEntry } from '../warmup-chip-sorting';
import type { WarmupCampaign, WhatsAppInst } from '../warmup-page-types';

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

function buildSortFixtures(): {
  instances: WhatsAppInst[];
  entries: ChipGroupEntry[];
} {
  const instances: WhatsAppInst[] = [
    {
      name: 'bruno',
      status: 'CONNECTED',
      phone: '5511911110001',
      dailyMsgCount: 15,
      maxDailyLimit: 200,
      dailyLimitToday: 200,
      warmupStage: 'FOUNDATION',
    },
    {
      name: 'ana',
      status: 'CONNECTED',
      phone: '5511911110002',
      dailyMsgCount: 40,
      maxDailyLimit: 200,
      dailyLimitToday: 200,
      warmupStage: 'MATURED',
    },
    {
      name: 'carlos',
      status: 'CONNECTED',
      phone: '5511911110003',
      dailyMsgCount: 5,
      maxDailyLimit: 200,
      dailyLimitToday: 200,
      warmupStage: 'EXPANSION',
    },
    {
      name: 'aa_offline',
      status: 'DISCONNECTED',
      phone: '5511911110004',
      dailyMsgCount: 99,
      maxDailyLimit: 200,
      dailyLimitToday: 200,
      warmupStage: 'MATURED',
    },
  ];

  const cBruno1 = makeCampaign({
    id: 'b1',
    sourceInstance: 'bruno',
    targetPhone: '5511922220001',
    status: 'RUNNING',
    msgsSentToday: 10,
    heatScore: 60,
    lastMessageAt: '2026-12-22T12:00:00.000Z',
    stats: {
      total: 120,
      successful: 110,
      successRate: 92,
      msgsToday: 10,
      consecutiveFailures: 0,
      lastMessage: { text: 'oi', at: '2026-12-22T12:00:00.000Z', type: 'TEXT' },
      messageTypeBreakdown: {},
    },
  });
  const cBruno2 = makeCampaign({
    id: 'b2',
    sourceInstance: 'bruno',
    targetPhone: '5511922220002',
    status: 'RUNNING',
    msgsSentToday: 5,
    heatScore: 50,
    stats: {
      total: 50,
      successful: 45,
      successRate: 90,
      msgsToday: 5,
      consecutiveFailures: 4,
      messageTypeBreakdown: {},
    },
  });
  const cBruno3 = makeCampaign({
    id: 'b3',
    sourceInstance: 'bruno',
    targetPhone: '5511922220003',
    status: 'PAUSED',
    msgsSentToday: 0,
    heatScore: 40,
  });

  const cAna1 = makeCampaign({
    id: 'a1',
    sourceInstance: 'ana',
    targetPhone: '5511933330001',
    status: 'PAUSED',
    msgsSentToday: 40,
    heatScore: 95,
    stats: {
      total: 500,
      successful: 490,
      successRate: 98,
      msgsToday: 40,
      consecutiveFailures: 0,
      lastMessage: {
        text: 'ola',
        at: '2026-12-22T15:00:00.000Z',
        type: 'TEXT',
      },
      messageTypeBreakdown: {},
    },
  });

  const cCarlos1 = makeCampaign({
    id: 'c1',
    sourceInstance: 'carlos',
    targetPhone: '5511944440001',
    status: 'RUNNING',
    msgsSentToday: 5,
    heatScore: 76,
    stats: {
      total: 200,
      successful: 195,
      successRate: 97,
      msgsToday: 5,
      consecutiveFailures: 1,
      lastMessage: {
        text: 'blz',
        at: '2026-12-22T10:00:00.000Z',
        type: 'TEXT',
      },
      messageTypeBreakdown: {},
    },
  });
  const cCarlos2 = makeCampaign({
    id: 'c2',
    sourceInstance: 'carlos',
    targetPhone: '5511944440002',
    status: 'PAUSED',
    msgsSentToday: 0,
    heatScore: 75,
  });

  const cOffline1 = makeCampaign({
    id: 'o1',
    sourceInstance: 'aa_offline',
    targetPhone: '5511955550001',
    status: 'RUNNING',
    msgsSentToday: 99,
    heatScore: 100,
    stats: {
      total: 999,
      successful: 999,
      successRate: 100,
      msgsToday: 99,
      consecutiveFailures: 0,
      lastMessage: {
        text: 'off',
        at: '2026-12-22T16:00:00.000Z',
        type: 'TEXT',
      },
      messageTypeBreakdown: {},
    },
  });
  const cOffline2 = makeCampaign({
    id: 'o2',
    sourceInstance: 'aa_offline',
    targetPhone: '5511955550002',
    status: 'RUNNING',
  });
  const cOffline3 = makeCampaign({
    id: 'o3',
    sourceInstance: 'aa_offline',
    targetPhone: '5511955550003',
    status: 'RUNNING',
  });
  const cOffline4 = makeCampaign({
    id: 'o4',
    sourceInstance: 'aa_offline',
    targetPhone: '5511955550004',
    status: 'RUNNING',
  });

  const allCampaigns = [
    cBruno1,
    cBruno2,
    cBruno3,
    cAna1,
    cCarlos1,
    cCarlos2,
    cOffline1,
    cOffline2,
    cOffline3,
    cOffline4,
  ];

  const ownByInst: Record<string, WarmupCampaign[]> = {
    bruno: [cBruno1, cBruno2, cBruno3],
    ana: [cAna1],
    carlos: [cCarlos1, cCarlos2],
    aa_offline: [cOffline1, cOffline2, cOffline3, cOffline4],
  };

  const entries: ChipGroupEntry[] = instances.map((inst) => ({
    instanceName: inst.name,
    ownCampaigns: ownByInst[inst.name],
    summary: buildChipGroupSummary({
      instanceName: inst.name,
      ownCampaigns: ownByInst[inst.name],
      allCampaigns,
      instances,
    }),
  }));

  return { instances, entries };
}

describe('sortChipGroups', () => {
  it('mantém chips offline sempre embaixo independentemente da ordenação', () => {
    const { instances, entries } = buildSortFixtures();
    const modes = [
      'active_first',
      'most_conversations',
      'least_conversations',
      'most_msgs_today',
      'most_msgs_total',
      'alpha_asc',
      'alpha_desc',
      'highest_heat',
      'most_cold_free',
      'recent_activity',
      'failures_first',
    ] as const;

    for (const mode of modes) {
      const sorted = sortChipGroups(entries, instances, mode);
      expect(sorted[sorted.length - 1].instanceName).toBe('aa_offline');
    }
  });

  it('ordena por quem tem mais conversas e menos conversas', () => {
    const { instances, entries } = buildSortFixtures();
    expect(
      sortChipGroups(entries, instances, 'most_conversations').map(
        (e) => e.instanceName
      )
    ).toEqual(['bruno', 'carlos', 'ana', 'aa_offline']);

    expect(
      sortChipGroups(entries, instances, 'least_conversations').map(
        (e) => e.instanceName
      )
    ).toEqual(['ana', 'carlos', 'bruno', 'aa_offline']);
  });

  it('ordena por quem mandou mais mensagens hoje e no total', () => {
    const { instances, entries } = buildSortFixtures();
    expect(
      sortChipGroups(entries, instances, 'most_msgs_today').map(
        (e) => e.instanceName
      )
    ).toEqual(['ana', 'bruno', 'carlos', 'aa_offline']);

    expect(
      sortChipGroups(entries, instances, 'most_msgs_total').map(
        (e) => e.instanceName
      )
    ).toEqual(['ana', 'carlos', 'bruno', 'aa_offline']);
  });

  it('ordena em ordem alfabética A→Z e Z→A mantendo offline no final', () => {
    const { instances, entries } = buildSortFixtures();
    expect(
      sortChipGroups(entries, instances, 'alpha_asc').map((e) => e.instanceName)
    ).toEqual(['ana', 'bruno', 'carlos', 'aa_offline']);

    expect(
      sortChipGroups(entries, instances, 'alpha_desc').map(
        (e) => e.instanceName
      )
    ).toEqual(['carlos', 'bruno', 'ana', 'aa_offline']);
  });

  it('ordena por maior heat, mais frias livres, atividade recente e falhas', () => {
    const { instances, entries } = buildSortFixtures();
    expect(
      sortChipGroups(entries, instances, 'highest_heat').map(
        (e) => e.instanceName
      )
    ).toEqual(['ana', 'carlos', 'bruno', 'aa_offline']);

    expect(
      sortChipGroups(entries, instances, 'most_cold_free').map(
        (e) => e.instanceName
      )
    ).toEqual(['carlos', 'bruno', 'ana', 'aa_offline']);

    expect(
      sortChipGroups(entries, instances, 'recent_activity').map(
        (e) => e.instanceName
      )
    ).toEqual(['ana', 'bruno', 'carlos', 'aa_offline']);

    expect(
      sortChipGroups(entries, instances, 'failures_first').map(
        (e) => e.instanceName
      )
    ).toEqual(['bruno', 'carlos', 'ana', 'aa_offline']);
  });
});
