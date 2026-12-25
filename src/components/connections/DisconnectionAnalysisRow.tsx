'use client';

import React from 'react';
import type { DisconnectionAnalysisItem } from '@/lib/repositories/disconnection-analysis-repository';
import { formatDateTimeBRT, formatRelativeTime } from './alert-modal-helpers';

export function formatAvgInterval(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.round(seconds / 60);
  return `${mins}min`;
}

function MetricCell({
  label,
  value,
  color,
  highlight = false,
}: {
  label: string;
  value: string;
  color: string;
  highlight?: boolean;
}) {
  return (
    <div
      style={{
        padding: '0.4rem 0.5rem',
        borderRadius: '6px',
        background: highlight ? 'rgba(239, 68, 68, 0.08)' : 'rgba(0,0,0,0.2)',
      }}
    >
      <div style={{ fontSize: '0.62rem', color: 'rgba(255,255,255,0.5)' }}>
        {label}
      </div>
      <div style={{ fontWeight: highlight ? 800 : 700, color }}>{value}</div>
    </div>
  );
}

export function DisconnectionAnalysisRow({
  item,
}: {
  item: DisconnectionAnalysisItem;
}) {
  const limitLabel =
    item.currentDailyLimit !== null
      ? `${item.currentDailyLimit}/dia`
      : 'removido';

  return (
    <div
      style={{
        padding: '0.75rem 0.85rem',
        borderRadius: '8px',
        background: 'rgba(255,255,255,0.025)',
        border: '1px solid rgba(255,255,255,0.07)',
        borderLeft: '3px solid #ef4444',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.45rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <strong style={{ fontSize: '0.84rem', color: 'white' }}>
            {item.profileName || item.instanceName}
          </strong>
          {item.profileName && (
            <span
              style={{
                fontSize: '0.65rem',
                padding: '1px 6px',
                borderRadius: '4px',
                background: 'rgba(255,255,255,0.08)',
                color: 'rgba(255,255,255,0.6)',
              }}
            >
              {item.instanceName}
            </span>
          )}
          {item.currentStatus && (
            <span
              style={{
                fontSize: '0.62rem',
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: '999px',
                background:
                  item.currentStatus === 'CONNECTED'
                    ? 'rgba(16,185,129,0.14)'
                    : 'rgba(239,68,68,0.14)',
                color:
                  item.currentStatus === 'CONNECTED' ? '#6ee7b7' : '#fca5a5',
              }}
            >
              {item.currentStatus === 'CONNECTED' ? 'ONLINE' : 'DESCONECTADO'}
            </span>
          )}
        </div>
        <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.55)' }}>
          {formatDateTimeBRT(item.disconnectedAt)} •{' '}
          {formatRelativeTime(item.disconnectedAt)}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: '0.45rem',
          fontSize: '0.7rem',
        }}
      >
        <MetricCell
          label="Disparos no dia"
          value={`${item.messagesSentToday} / ${item.dailyLimit}`}
          color="#fca5a5"
          highlight
        />
        <MetricCell
          label="Disparos na semana"
          value={`${item.messagesSentWeek} msgs`}
          color="white"
        />
        <MetricCell
          label="Intervalo médio"
          value={formatAvgInterval(item.averageSendIntervalSeconds)}
          color="#fcd34d"
        />
        <MetricCell
          label="Saúde / Limite atual"
          value={`${item.healthScore}% • ${limitLabel}`}
          color="rgba(255,255,255,0.85)"
        />
      </div>

      <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.72)' }}>
        {item.analysis}
      </div>

      {item.recommendations.length > 0 && (
        <ul
          style={{
            margin: 0,
            paddingLeft: '1.1rem',
            fontSize: '0.68rem',
            color: 'rgba(255,255,255,0.6)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.18rem',
          }}
        >
          {item.recommendations.map((rec, idx) => (
            <li key={idx}>{rec}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
