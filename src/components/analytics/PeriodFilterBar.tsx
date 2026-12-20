'use client';

import React from 'react';
import { Calendar } from 'lucide-react';
import {
  ANALYTICS_PERIOD_OPTIONS,
  type AnalyticsPeriod,
} from '@/lib/analytics/periods';

export function PeriodFilterBar({
  period,
  onChange,
}: {
  period: AnalyticsPeriod;
  onChange: (period: AnalyticsPeriod) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Filtrar período"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '0.35rem',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          fontSize: '0.78rem',
          color: 'var(--text-muted)',
          marginRight: '0.25rem',
        }}
      >
        <Calendar size={14} />
        Período:
      </span>
      {ANALYTICS_PERIOD_OPTIONS.map((opt) => {
        const active = period === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            title={opt.label}
            style={{
              padding: '0.38rem 0.78rem',
              borderRadius: '999px',
              fontSize: '0.8rem',
              fontWeight: active ? 700 : 500,
              cursor: 'pointer',
              background: active
                ? 'rgba(59, 130, 246, 0.18)'
                : 'rgba(255, 255, 255, 0.04)',
              color: active ? '#60a5fa' : 'var(--text-secondary)',
              border: active
                ? '1px solid rgba(59, 130, 246, 0.45)'
                : '1px solid var(--border)',
              transition: 'all 0.15s ease',
            }}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
}
