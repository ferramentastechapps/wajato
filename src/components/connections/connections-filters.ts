import type { Instance } from './connections-types';

export type PhaseFilter =
  'ALL' | 'COLD' | 'WARMING' | 'FOUNDATION' | 'EXPANSION' | 'MATURED';

export type ActivationFilter =
  | 'ALL'
  | 'ALLOW_CAMPAIGNS'
  | 'BLOCKED_CAMPAIGNS'
  | 'PAUSED_UNREPLIED'
  | 'AUTO_WARMUP'
  | 'OFFICIAL'
  | 'CONNECTED'
  | 'DISCONNECTED';

export type SortOption =
  'alpha_asc' | 'alpha_desc' | 'warmup_desc' | 'warmup_asc';

export interface ConnectionsFilterState {
  search: string;
  phase: PhaseFilter;
  activation: ActivationFilter;
  sortBy: SortOption;
}

export interface ToggleOverrides {
  allowCampaignsState?: Record<string, boolean>;
  isOfficialState?: Record<string, boolean>;
  autoWarmupState?: Record<string, boolean>;
}

export const DEFAULT_CONNECTIONS_FILTERS: ConnectionsFilterState = {
  search: '',
  phase: 'ALL',
  activation: 'ALL',
  sortBy: 'alpha_asc',
};

/** Returns whether an instance has completed warmup maturation. */
export function isInstanceMatured(inst: Instance): boolean {
  if (inst.warmupStage === 'EXPANSION') return false;
  return (
    Boolean(inst.isMatured) ||
    inst.activeWarmupType === 'MATURED' ||
    inst.activeWarmupType === 'WARMED' ||
    inst.warmupStage === 'MATURED' ||
    (inst.warmupProgress ?? 0) >= 100
  );
}

/** Returns whether an instance is cold (never started warmup). */
export function isInstanceCold(inst: Instance): boolean {
  return (
    !isInstanceMatured(inst) &&
    (inst.warmupStage ?? 'FOUNDATION') === 'FOUNDATION' &&
    inst.activeWarmupType === 'NONE' &&
    getEffectiveWarmupPct(inst) === 0
  );
}

/** Computes the effective 0–100 warmup percentage shown on instance cards. */
export function getEffectiveWarmupPct(inst: Instance): number {
  const progress = inst.warmupProgress ?? 0;
  if (isInstanceMatured(inst) && progress === 0) return 100;
  return Math.max(0, Math.min(100, progress));
}

/** Returns true when a connected instance is blocked due to unreplied limit. */
export function isInstancePausedUnreplied(inst: Instance): boolean {
  return (
    inst.status === 'CONNECTED' &&
    Boolean(inst.unrepliedBlockEnabled) &&
    (inst.unrepliedMsgCount ?? 0) >= (inst.maxUnrepliedLimit ?? 20)
  );
}

/** Resolves effective toggle flags taking optimistic client overrides into account. */
export function getEffectiveFlags(inst: Instance, overrides?: ToggleOverrides) {
  return {
    allowCampaigns:
      overrides?.allowCampaignsState?.[inst.name] ??
      Boolean(inst.allowCampaigns),
    isOfficial:
      overrides?.isOfficialState?.[inst.name] ?? Boolean(inst.isOfficial),
    autoWarmup:
      overrides?.autoWarmupState?.[inst.name] ?? Boolean(inst.autoWarmup),
  };
}

const PHASE_MATCHERS: Record<
  Exclude<PhaseFilter, 'ALL'>,
  (inst: Instance) => boolean
> = {
  COLD: (inst) => isInstanceCold(inst),
  WARMING: (inst) =>
    !isInstanceMatured(inst) &&
    (inst.activeWarmupType === 'SINGLE' ||
      inst.activeWarmupType === 'POOL' ||
      getEffectiveWarmupPct(inst) > 0),
  FOUNDATION: (inst) =>
    !isInstanceMatured(inst) &&
    !isInstanceCold(inst) &&
    (inst.warmupStage ?? 'FOUNDATION') === 'FOUNDATION',
  EXPANSION: (inst) =>
    !isInstanceMatured(inst) && inst.warmupStage === 'EXPANSION',
  MATURED: (inst) => isInstanceMatured(inst),
};

/** Checks if an instance matches the selected warmup phase filter. */
export function matchesPhaseFilter(
  inst: Instance,
  phase: PhaseFilter
): boolean {
  if (phase === 'ALL') return true;
  return PHASE_MATCHERS[phase](inst);
}

const ACTIVATION_MATCHERS: Record<
  Exclude<ActivationFilter, 'ALL'>,
  (inst: Instance, overrides?: ToggleOverrides) => boolean
> = {
  ALLOW_CAMPAIGNS: (inst, ov) => getEffectiveFlags(inst, ov).allowCampaigns,
  BLOCKED_CAMPAIGNS: (inst, ov) => !getEffectiveFlags(inst, ov).allowCampaigns,
  PAUSED_UNREPLIED: (inst) => isInstancePausedUnreplied(inst),
  AUTO_WARMUP: (inst, ov) => getEffectiveFlags(inst, ov).autoWarmup,
  OFFICIAL: (inst, ov) => getEffectiveFlags(inst, ov).isOfficial,
  CONNECTED: (inst) => inst.status === 'CONNECTED',
  DISCONNECTED: (inst) => inst.status !== 'CONNECTED',
};

/** Checks if an instance matches the selected activation or status filter. */
export function matchesActivationFilter(
  inst: Instance,
  activation: ActivationFilter,
  overrides?: ToggleOverrides
): boolean {
  if (activation === 'ALL') return true;
  return ACTIVATION_MATCHERS[activation](inst, overrides);
}

function getDisplayLabel(inst: Instance): string {
  return (inst.profileName || inst.name).trim();
}

function compareDisplayName(a: Instance, b: Instance): number {
  const byLabel = getDisplayLabel(a).localeCompare(
    getDisplayLabel(b),
    'pt-BR',
    { numeric: true, sensitivity: 'base' }
  );
  if (byLabel !== 0) return byLabel;
  return a.name.localeCompare(b.name, 'pt-BR', {
    numeric: true,
    sensitivity: 'base',
  });
}

function matchesSearchQuery(inst: Instance, rawSearch: string): boolean {
  const q = rawSearch.trim().toLowerCase();
  if (!q) return true;
  return (
    inst.name.toLowerCase().includes(q) ||
    (inst.profileName || '').toLowerCase().includes(q) ||
    (inst.phone || '').toLowerCase().includes(q)
  );
}

/** Filters and sorts instances according to user-selected criteria. */
export function filterAndSortInstances(
  instances: Instance[],
  filters: ConnectionsFilterState,
  overrides?: ToggleOverrides
): Instance[] {
  const filtered = instances.filter(
    (inst) =>
      matchesSearchQuery(inst, filters.search) &&
      matchesPhaseFilter(inst, filters.phase) &&
      matchesActivationFilter(inst, filters.activation, overrides)
  );

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'alpha_desc') return compareDisplayName(b, a);
    if (filters.sortBy === 'warmup_desc' || filters.sortBy === 'warmup_asc') {
      const dir = filters.sortBy === 'warmup_desc' ? -1 : 1;
      const pctDiff =
        (getEffectiveWarmupPct(a) - getEffectiveWarmupPct(b)) * dir;
      if (pctDiff !== 0) return pctDiff;
      const heatDiff = ((a.heatScore ?? 0) - (b.heatScore ?? 0)) * dir;
      if (heatDiff !== 0) return heatDiff;
    }
    return compareDisplayName(a, b);
  });
}

/** Counts instances per phase and activation option for filter badges. */
export function computeConnectionFilterCounts(
  instances: Instance[],
  overrides?: ToggleOverrides
) {
  const phases: Record<PhaseFilter, number> = {
    ALL: instances.length,
    COLD: 0,
    WARMING: 0,
    FOUNDATION: 0,
    EXPANSION: 0,
    MATURED: 0,
  };
  const activations: Record<ActivationFilter, number> = {
    ALL: instances.length,
    ALLOW_CAMPAIGNS: 0,
    BLOCKED_CAMPAIGNS: 0,
    PAUSED_UNREPLIED: 0,
    AUTO_WARMUP: 0,
    OFFICIAL: 0,
    CONNECTED: 0,
    DISCONNECTED: 0,
  };

  for (const inst of instances) {
    for (const p of Object.keys(PHASE_MATCHERS) as Array<
      Exclude<PhaseFilter, 'ALL'>
    >) {
      if (PHASE_MATCHERS[p](inst)) phases[p] += 1;
    }
    for (const a of Object.keys(ACTIVATION_MATCHERS) as Array<
      Exclude<ActivationFilter, 'ALL'>
    >) {
      if (ACTIVATION_MATCHERS[a](inst, overrides)) activations[a] += 1;
    }
  }

  return { phases, activations };
}
