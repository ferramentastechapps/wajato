import { describe, expect, it } from 'vitest';
import {
  computeConnectionFilterCounts,
  DEFAULT_CONNECTIONS_FILTERS,
  filterAndSortInstances,
  getEffectiveWarmupPct,
  isInstanceMatured,
  isInstancePausedUnreplied,
} from '../connections-filters';
import type { Instance } from '../connections-types';

function makeInstance(
  overrides: Partial<Instance> & Pick<Instance, 'id' | 'name'>
): Instance {
  return {
    status: 'CONNECTED',
    phone: '5511999990000',
    qrCode: null,
    profileName: overrides.name,
    profilePicUrl: null,
    warmupProgress: 0,
    heatScore: 0,
    activeWarmupType: 'NONE',
    warmupStage: 'FOUNDATION',
    warmupCampaignId: null,
    warmupPoolId: null,
    proxy: 'http://proxy:8080',
    dailyMsgCount: 0,
    hourlyMsgCount: 0,
    healthScore: 100,
    lastMessageAt: null,
    isInCooldown: false,
    protectionScore: 100,
    alerts: [],
    unrepliedMsgCount: 0,
    maxUnrepliedLimit: 5,
    unrepliedBlockEnabled: true,
    allowCampaigns: false,
    isOfficial: false,
    isMatured: false,
    autoWarmup: false,
    companyId: null,
    ...overrides,
  };
}

const SAMPLE_INSTANCES: Instance[] = [
  makeInstance({
    id: '1',
    name: 'alan',
    profileName: 'Alan',
    warmupProgress: 0,
    activeWarmupType: 'NONE',
    warmupStage: 'FOUNDATION',
    allowCampaigns: false,
  }),
  makeInstance({
    id: '2',
    name: 'anaisa',
    profileName: 'Anaisa',
    warmupProgress: 63,
    heatScore: 63,
    activeWarmupType: 'SINGLE',
    warmupStage: 'EXPANSION',
    allowCampaigns: true,
    autoWarmup: true,
  }),
  makeInstance({
    id: '3',
    name: 'michelle',
    profileName: 'Michelle',
    warmupProgress: 100,
    heatScore: 100,
    activeWarmupType: 'MATURED',
    warmupStage: 'MATURED',
    isMatured: true,
    allowCampaigns: true,
    isOfficial: true,
    unrepliedMsgCount: 9,
    maxUnrepliedLimit: 5,
    unrepliedBlockEnabled: true,
  }),
  makeInstance({
    id: '4',
    name: 'bruno',
    profileName: 'Bruno',
    status: 'DISCONNECTED',
    warmupProgress: 15,
    heatScore: 20,
    activeWarmupType: 'POOL',
    warmupStage: 'FOUNDATION',
    allowCampaigns: false,
  }),
];

describe('connections-filters', () => {
  it('identifies matured and paused-unreplied instances accurately', () => {
    expect(isInstanceMatured(SAMPLE_INSTANCES[0])).toBe(false);
    expect(isInstanceMatured(SAMPLE_INSTANCES[2])).toBe(true);
    expect(getEffectiveWarmupPct(SAMPLE_INSTANCES[2])).toBe(100);
    expect(isInstancePausedUnreplied(SAMPLE_INSTANCES[2])).toBe(true);
    expect(isInstancePausedUnreplied(SAMPLE_INSTANCES[0])).toBe(false);
  });

  it('filters by warmup phases', () => {
    const cold = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      phase: 'COLD',
    });
    expect(cold.map((i) => i.name)).toEqual(['alan']);

    const warming = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      phase: 'WARMING',
    });
    expect(warming.map((i) => i.name)).toEqual(['anaisa', 'bruno']);

    const expansion = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      phase: 'EXPANSION',
    });
    expect(expansion.map((i) => i.name)).toEqual(['anaisa']);

    const matured = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      phase: 'MATURED',
    });
    expect(matured.map((i) => i.name)).toEqual(['michelle']);

    const foundation = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      phase: 'FOUNDATION',
    });
    expect(foundation.map((i) => i.name)).toEqual(['bruno']);
  });

  it('mantém chip em Fase 2: Expansão mesmo com progresso 70% ou 100% sem maturação final', () => {
    const expansionAt70 = makeInstance({
      id: '5',
      name: 'chip70',
      warmupProgress: 70,
      activeWarmupType: 'SINGLE',
      warmupStage: 'EXPANSION',
      isMatured: false,
    });
    const expansionAt100 = makeInstance({
      id: '6',
      name: 'chip100exp',
      warmupProgress: 100,
      activeWarmupType: 'SINGLE',
      warmupStage: 'EXPANSION',
      isMatured: false,
    });

    expect(isInstanceMatured(expansionAt70)).toBe(false);
    expect(isInstanceMatured(expansionAt100)).toBe(false);

    const filtered = filterAndSortInstances([expansionAt70, expansionAt100], {
      ...DEFAULT_CONNECTIONS_FILTERS,
      phase: 'EXPANSION',
    });
    expect(filtered.map((i) => i.name)).toEqual(['chip70', 'chip100exp']);
  });

  it('filters by activation states and respects optimistic overrides', () => {
    const allowed = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      activation: 'ALLOW_CAMPAIGNS',
    });
    expect(allowed.map((i) => i.name)).toEqual(['anaisa', 'michelle']);

    const withOverride = filterAndSortInstances(
      SAMPLE_INSTANCES,
      {
        ...DEFAULT_CONNECTIONS_FILTERS,
        activation: 'ALLOW_CAMPAIGNS',
      },
      { allowCampaignsState: { alan: true, anaisa: false } }
    );
    expect(withOverride.map((i) => i.name)).toEqual(['alan', 'michelle']);

    const paused = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      activation: 'PAUSED_UNREPLIED',
    });
    expect(paused.map((i) => i.name)).toEqual(['michelle']);

    const disconnected = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      activation: 'DISCONNECTED',
    });
    expect(disconnected.map((i) => i.name)).toEqual(['bruno']);
  });

  it('sorts alphabetically (A-Z and Z-A) and by warmup level (desc and asc)', () => {
    const alphaAsc = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      sortBy: 'alpha_asc',
    });
    expect(alphaAsc.map((i) => i.name)).toEqual([
      'alan',
      'anaisa',
      'bruno',
      'michelle',
    ]);

    const alphaDesc = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      sortBy: 'alpha_desc',
    });
    expect(alphaDesc.map((i) => i.name)).toEqual([
      'michelle',
      'bruno',
      'anaisa',
      'alan',
    ]);

    const warmupDesc = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      sortBy: 'warmup_desc',
    });
    expect(warmupDesc.map((i) => i.name)).toEqual([
      'michelle',
      'anaisa',
      'bruno',
      'alan',
    ]);

    const warmupAsc = filterAndSortInstances(SAMPLE_INSTANCES, {
      ...DEFAULT_CONNECTIONS_FILTERS,
      sortBy: 'warmup_asc',
    });
    expect(warmupAsc.map((i) => i.name)).toEqual([
      'alan',
      'bruno',
      'anaisa',
      'michelle',
    ]);
  });

  it('computes accurate counts for phases and activations', () => {
    const counts = computeConnectionFilterCounts(SAMPLE_INSTANCES);
    expect(counts.phases).toEqual({
      ALL: 4,
      COLD: 1,
      WARMING: 2,
      FOUNDATION: 1,
      EXPANSION: 1,
      MATURED: 1,
    });
    expect(counts.activations).toEqual({
      ALL: 4,
      ALLOW_CAMPAIGNS: 2,
      BLOCKED_CAMPAIGNS: 2,
      PAUSED_UNREPLIED: 1,
      AUTO_WARMUP: 1,
      OFFICIAL: 1,
      CONNECTED: 3,
      DISCONNECTED: 1,
    });
  });
});
