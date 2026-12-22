'use client';

import React from 'react';
import { ArrowUpDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { CHIP_SORT_OPTIONS, type ChipSortOption } from './warmup-chip-sorting';

export function WarmupChipSortToolbar({
  totalChips,
  onlineCount,
  offlineCount,
  sortBy,
  hasExpandedChips,
  onSortChange,
  onToggleAll,
}: {
  totalChips: number;
  onlineCount: number;
  offlineCount: number;
  sortBy: ChipSortOption;
  hasExpandedChips: boolean;
  onSortChange: (sortBy: ChipSortOption) => void;
  onToggleAll: () => void;
}) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '0.75rem 1rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        flexWrap: 'wrap',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          fontSize: '0.82rem',
          color: 'var(--text-secondary)',
          flexWrap: 'wrap',
        }}
      >
        <strong style={{ color: 'var(--text-primary)' }}>
          {totalChips} chip{totalChips !== 1 ? 's' : ''}
        </strong>
        <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
          {onlineCount} online
        </span>
        {offlineCount > 0 && (
          <span
            className="badge badge-error"
            style={{ fontSize: '0.7rem' }}
            title="Chips offline ficam sempre agrupados na parte inferior"
          >
            {offlineCount} offline (embaixo)
          </span>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.65rem',
          flexWrap: 'wrap',
        }}
      >
        <label
          htmlFor="warmup-chip-sort"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: 'var(--text-secondary)',
          }}
        >
          <ArrowUpDown size={14} />
          <span>Ordenar por:</span>
        </label>

        <select
          id="warmup-chip-sort"
          className="input-control"
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as ChipSortOption)}
          style={{
            width: 'auto',
            minWidth: '220px',
            padding: '0.42rem 0.9rem',
            fontSize: '0.82rem',
          }}
        >
          {CHIP_SORT_OPTIONS.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              style={{ background: '#0f172a', color: '#f8fafc' }}
            >
              {opt.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onToggleAll}
          style={{
            minHeight: '36px',
            padding: '0.4rem 0.85rem',
            fontSize: '0.78rem',
          }}
          title={
            hasExpandedChips
              ? 'Fechar todas as abas dos chips'
              : 'Abrir todas as abas dos chips'
          }
        >
          {hasExpandedChips ? (
            <>
              <ChevronsDownUp size={14} />
              <span>Fechar todas</span>
            </>
          ) : (
            <>
              <ChevronsUpDown size={14} />
              <span>Abrir todas</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
