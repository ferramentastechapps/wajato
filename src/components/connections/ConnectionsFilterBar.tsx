'use client';

import React from 'react';
import { ArrowUpDown, Filter, Search, X } from 'lucide-react';
import {
  DEFAULT_CONNECTIONS_FILTERS,
  type ActivationFilter,
  type ConnectionsFilterState,
  type PhaseFilter,
  type SortOption,
} from './connections-filters';

const PHASE_OPTIONS: Array<{ value: PhaseFilter; label: string }> = [
  { value: 'ALL', label: 'Todas as Fases' },
  { value: 'COLD', label: '🧊 Chip Frio' },
  { value: 'WARMING', label: '🔥 Em Aquecimento' },
  { value: 'FOUNDATION', label: '🌱 Fase 1: Fundação' },
  { value: 'EXPANSION', label: '🚀 Fase 2: Expansão' },
  { value: 'MATURED', label: '🛡️ Fase 3: Maturado' },
];

const ACTIVATION_OPTIONS: Array<{
  value: ActivationFilter;
  label: string;
  accent: string;
}> = [
  { value: 'ALL', label: 'Todos', accent: '#3b82f6' },
  {
    value: 'ALLOW_CAMPAIGNS',
    label: '✅ Permitido p/ Disparos',
    accent: '#3b82f6',
  },
  {
    value: 'BLOCKED_CAMPAIGNS',
    label: '🚫 Bloqueado p/ Disparos',
    accent: '#94a3b8',
  },
  {
    value: 'PAUSED_UNREPLIED',
    label: '🛑 Pausado sem Resposta',
    accent: '#ef4444',
  },
  { value: 'AUTO_WARMUP', label: '🔥 Auto-Aquecimento', accent: '#fb923c' },
  { value: 'OFFICIAL', label: '⭐ Oficial', accent: '#f5c518' },
  { value: 'CONNECTED', label: '🟢 Online', accent: '#10b981' },
  { value: 'DISCONNECTED', label: '🔴 Desconectado', accent: '#ef4444' },
];

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'alpha_asc', label: 'Ordem Alfabética (A → Z)' },
  { value: 'alpha_desc', label: 'Ordem Alfabética (Z → A)' },
  { value: 'warmup_desc', label: 'Aquecimento (Maior → Menor)' },
  { value: 'warmup_asc', label: 'Aquecimento (Menor → Maior)' },
];

interface ConnectionsFilterBarProps {
  filters: ConnectionsFilterState;
  onChange: (next: ConnectionsFilterState) => void;
  totalCount: number;
  filteredCount: number;
  counts: {
    phases: Record<PhaseFilter, number>;
    activations: Record<ActivationFilter, number>;
  };
}

function ActivationPill({
  option,
  count,
  active,
  onSelect,
}: {
  option: (typeof ACTIVATION_OPTIONS)[number];
  count: number;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: '0.35rem 0.7rem',
        borderRadius: '999px',
        fontSize: '0.75rem',
        fontWeight: active ? 700 : 500,
        cursor: 'pointer',
        border: active
          ? `1px solid ${option.accent}70`
          : '1px solid var(--border)',
        background: active ? `${option.accent}20` : 'var(--bg-input)',
        color: active ? option.accent : 'var(--text-secondary)',
        transition: 'all 0.15s ease',
      }}
    >
      <span>{option.label}</span>
      <span
        style={{
          fontSize: '0.68rem',
          fontWeight: 700,
          padding: '0.05rem 0.38rem',
          borderRadius: '999px',
          background: active ? `${option.accent}30` : 'rgba(255,255,255,0.06)',
          color: active ? option.accent : 'var(--text-muted)',
        }}
      >
        {count}
      </span>
    </button>
  );
}

function FilterCountSummary({
  filteredCount,
  totalCount,
  hasActiveFilter,
  onClear,
}: {
  filteredCount: number;
  totalCount: number;
  hasActiveFilter: boolean;
  onClear: () => void;
}) {
  return (
    <div
      style={{
        marginLeft: 'auto',
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        fontSize: '0.75rem',
        color: 'var(--text-muted)',
      }}
    >
      <span>
        Mostrando{' '}
        <strong style={{ color: 'var(--text-primary)' }}>
          {filteredCount}
        </strong>{' '}
        de {totalCount}
      </span>
      {hasActiveFilter && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onClear}
          style={{
            padding: '0.25rem 0.6rem',
            minHeight: '28px',
            fontSize: '0.72rem',
          }}
        >
          <X size={12} />
          Limpar
        </button>
      )}
    </div>
  );
}

function FilterControlsRow({
  filters,
  onChange,
  totalCount,
  filteredCount,
  phaseCounts,
}: {
  filters: ConnectionsFilterState;
  onChange: (next: ConnectionsFilterState) => void;
  totalCount: number;
  filteredCount: number;
  phaseCounts: Record<PhaseFilter, number>;
}) {
  const hasActiveFilter =
    filters.search.trim() !== '' ||
    filters.phase !== 'ALL' ||
    filters.activation !== 'ALL';

  const selectStyle: React.CSSProperties = {
    padding: '0.45rem 0.85rem',
    fontSize: '0.8rem',
    minWidth: '190px',
    width: 'auto',
    cursor: 'pointer',
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '0.65rem',
      }}
    >
      <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 180 }}>
        <Search
          size={14}
          style={{
            position: 'absolute',
            left: '0.85rem',
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text-muted)',
          }}
        />
        <input
          type="text"
          className="input-control"
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          placeholder="Buscar chip por nome ou telefone..."
          aria-label="Buscar chip por nome ou telefone"
          style={{
            padding: '0.45rem 0.85rem 0.45rem 2.2rem',
            fontSize: '0.8rem',
          }}
        />
      </div>

      <label
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.4rem',
          fontSize: '0.75rem',
          color: 'var(--text-secondary)',
        }}
      >
        <Filter size={13} />
        <span>Fase:</span>
        <select
          className="input-control"
          aria-label="Filtrar por fase"
          style={selectStyle}
          value={filters.phase}
          onChange={(e) =>
            onChange({ ...filters, phase: e.target.value as PhaseFilter })
          }
        >
          {PHASE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label} ({phaseCounts[opt.value]})
            </option>
          ))}
        </select>
      </label>

      <label
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.4rem',
          fontSize: '0.75rem',
          color: 'var(--text-secondary)',
        }}
      >
        <ArrowUpDown size={13} />
        <span>Ordenar:</span>
        <select
          className="input-control"
          aria-label="Ordenar conexões"
          style={selectStyle}
          value={filters.sortBy}
          onChange={(e) =>
            onChange({ ...filters, sortBy: e.target.value as SortOption })
          }
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>

      <FilterCountSummary
        filteredCount={filteredCount}
        totalCount={totalCount}
        hasActiveFilter={hasActiveFilter}
        onClear={() =>
          onChange({
            ...DEFAULT_CONNECTIONS_FILTERS,
            sortBy: filters.sortBy,
          })
        }
      />
    </div>
  );
}

export function ConnectionsFilterBar({
  filters,
  onChange,
  totalCount,
  filteredCount,
  counts,
}: ConnectionsFilterBarProps) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '1rem 1.25rem',
        marginBottom: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
      }}
    >
      <FilterControlsRow
        filters={filters}
        onChange={onChange}
        totalCount={totalCount}
        filteredCount={filteredCount}
        phaseCounts={counts.phases}
      />
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.45rem',
        }}
      >
        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 600,
            color: 'var(--text-muted)',
            marginRight: '0.2rem',
          }}
        >
          Ativações:
        </span>
        {ACTIVATION_OPTIONS.map((option) => {
          const isActive = filters.activation === option.value;
          return (
            <ActivationPill
              key={option.value}
              option={option}
              count={counts.activations[option.value]}
              active={isActive}
              onSelect={() =>
                onChange({
                  ...filters,
                  activation:
                    isActive && option.value !== 'ALL' ? 'ALL' : option.value,
                })
              }
            />
          );
        })}
      </div>
    </div>
  );
}
