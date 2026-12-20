'use client';

import React from 'react';
import { Plus, Sliders } from 'lucide-react';

function MetricTile({
  value,
  subValue,
  label,
  color,
  title,
}: {
  value: string | number;
  subValue?: string;
  label: string;
  color: string;
  title?: string;
}) {
  return (
    <div
      style={{
        padding: '0.42rem 0.75rem',
        borderRadius: '10px',
        background: 'var(--bg-tertiary)',
        border: '1px solid var(--border)',
        textAlign: 'center',
        minWidth: '76px',
      }}
      title={title}
    >
      <div style={{ fontSize: '0.98rem', fontWeight: 700, color }}>
        {value}
        {subValue && (
          <span
            style={{
              fontSize: '0.7rem',
              fontWeight: 500,
              color: 'var(--text-muted)',
            }}
          >
            {subValue}
          </span>
        )}
      </div>
      <div
        style={{
          fontSize: '0.64rem',
          color: 'var(--text-muted)',
          whiteSpace: 'nowrap',
          marginTop: '1px',
        }}
      >
        {label}
      </div>
    </div>
  );
}

export function WarmupChipHeaderMetrics({
  realChipHeat,
  chipTotalMsgsToday,
  dailyLimitToday,
  baseLimit,
  coldRemaining,
  onEditCapacity,
  onNewCampaign,
}: {
  realChipHeat: number;
  chipTotalMsgsToday: number;
  dailyLimitToday: number;
  baseLimit: number;
  coldRemaining: number;
  onEditCapacity: () => void;
  onNewCampaign: () => void;
}) {
  const heatColor =
    realChipHeat >= 80
      ? 'var(--success)'
      : realChipHeat >= 50
        ? 'var(--warning)'
        : 'var(--text-muted)';
  const todayColor =
    chipTotalMsgsToday >= dailyLimitToday
      ? 'var(--error)'
      : 'var(--text-primary)';
  const coldColor =
    coldRemaining > 0 ? 'var(--secondary)' : 'var(--text-muted)';

  return (
    <div
      style={{
        display: 'flex',
        gap: '0.65rem',
        alignItems: 'center',
        flexShrink: 0,
        flexWrap: 'wrap',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <MetricTile value={realChipHeat} label="🔥 Heat" color={heatColor} />

      <MetricTile
        value={chipTotalMsgsToday}
        subValue={`/${dailyLimitToday}`}
        label="🎲 Hoje (±10)"
        color={todayColor}
        title={`Cota de hoje com variação anti-robô (base ${baseLimit}): ${dailyLimitToday} msgs`}
      />

      <MetricTile
        value={`+${coldRemaining}`}
        label="❄️ Frias Livres"
        color={coldColor}
        title="Capacidade segura livre hoje para disparos frios em campanhas."
      />

      <button
        type="button"
        className="btn btn-secondary"
        style={{
          minHeight: '34px',
          padding: '0.38rem 0.85rem',
          fontSize: '0.78rem',
        }}
        onClick={onEditCapacity}
        title="Ajustar capacidade base diária (ex: 200, 250, 300...) e ver jitter diário"
      >
        <Sliders size={13} />
        <span>Limites</span>
      </button>

      <button
        type="button"
        className="btn btn-primary"
        style={{
          minHeight: '34px',
          padding: '0.38rem 0.9rem',
          fontSize: '0.78rem',
        }}
        onClick={onNewCampaign}
        title="Adicionar nova conversa de aquecimento para este chip"
      >
        <Plus size={14} />
        <span>Conversa</span>
      </button>
    </div>
  );
}
