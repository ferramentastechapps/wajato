'use client';

import React from 'react';
import { Filter, Search, X } from 'lucide-react';
import {
  CAMPAIGN_FILTER_OPTIONS,
  type CampaignFilterOption,
  type CampaignStatusFilter,
} from './campaign-filters';

interface CampaignFilterBarProps {
  statusFilter: CampaignStatusFilter;
  onStatusFilterChange: (next: CampaignStatusFilter) => void;
  search: string;
  onSearchChange: (next: string) => void;
  counts: Record<CampaignStatusFilter, number>;
  filteredCount: number;
  totalCount: number;
}

function StatusFilterPill({
  option,
  count,
  active,
  onSelect,
}: {
  option: CampaignFilterOption;
  count: number;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="campaign-filter-pill"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: '0.4rem 0.75rem',
        borderRadius: '999px',
        fontSize: '0.75rem',
        fontWeight: active ? 700 : 500,
        cursor: 'pointer',
        border: active
          ? `1px solid ${option.accent}75`
          : '1px solid var(--border)',
        background: active ? `${option.accent}22` : 'var(--bg-input)',
        color: active ? option.accent : 'var(--text-secondary)',
        transition: 'all 0.15s ease',
        whiteSpace: 'nowrap',
      }}
    >
      <span>{option.label}</span>
      <span
        style={{
          fontSize: '0.68rem',
          fontWeight: 700,
          padding: '0.05rem 0.4rem',
          borderRadius: '999px',
          background: active ? `${option.accent}33` : 'rgba(255,255,255,0.07)',
          color: active ? option.accent : 'var(--text-muted)',
        }}
      >
        {count}
      </span>
    </button>
  );
}

export function CampaignFilterBar({
  statusFilter,
  onStatusFilterChange,
  search,
  onSearchChange,
  counts,
  filteredCount,
  totalCount,
}: CampaignFilterBarProps) {
  const hasActiveFilter = statusFilter !== 'ALL' || search.trim().length > 0;

  return (
    <div
      className="card-glass campaign-filter-card"
      style={{ marginBottom: '1.25rem' }}
    >
      <div className="campaign-filter-top">
        <div
          style={{
            position: 'relative',
            flex: '1 1 240px',
            minWidth: 0,
            maxWidth: '100%',
          }}
        >
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: '0.9rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            className="input-control"
            placeholder="Buscar campanha, template, grupo ou empresa..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            style={{
              paddingLeft: '2.25rem',
              paddingRight: search ? '2.25rem' : '1rem',
              minHeight: '38px',
              paddingTop: '0.5rem',
              paddingBottom: '0.5rem',
            }}
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpar busca"
              style={{
                position: 'absolute',
                right: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
            marginLeft: 'auto',
            flexWrap: 'wrap',
          }}
        >
          <Filter size={13} />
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
              className="btn btn-secondary campaign-action-btn"
              onClick={() => {
                onStatusFilterChange('ALL');
                onSearchChange('');
              }}
            >
              <X size={12} /> Limpar
            </button>
          )}
        </div>
      </div>

      <div className="campaign-filter-pills">
        {CAMPAIGN_FILTER_OPTIONS.filter(
          (opt) =>
            opt.value === 'ALL' ||
            opt.value === 'SENDING' ||
            opt.value === 'AWAITING_REPLIES' ||
            counts[opt.value] > 0 ||
            statusFilter === opt.value
        ).map((opt) => (
          <StatusFilterPill
            key={opt.value}
            option={opt}
            count={counts[opt.value]}
            active={statusFilter === opt.value}
            onSelect={() =>
              onStatusFilterChange(
                statusFilter === opt.value && opt.value !== 'ALL'
                  ? 'ALL'
                  : opt.value
              )
            }
          />
        ))}
      </div>
    </div>
  );
}
