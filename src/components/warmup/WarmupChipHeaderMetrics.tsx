'use client';

import React from 'react';
import { Plus, Sliders } from 'lucide-react';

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
  return (
    <div
      style={{
        display: 'flex',
        gap: '1rem',
        alignItems: 'center',
        flexShrink: 0,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            fontSize: '1.05rem',
            fontWeight: 800,
            color:
              realChipHeat >= 80
                ? '#10b981'
                : realChipHeat >= 50
                  ? '#f59e0b'
                  : '#6b7280',
          }}
        >
          {realChipHeat}
        </div>
        <div
          style={{
            fontSize: '0.62rem',
            color: 'rgba(255,255,255,0.35)',
            whiteSpace: 'nowrap',
          }}
        >
          🔥 Heat
        </div>
      </div>

      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            fontSize: '1.05rem',
            fontWeight: 800,
            color: chipTotalMsgsToday >= dailyLimitToday ? '#ef4444' : 'white',
          }}
        >
          {chipTotalMsgsToday}
          <span
            style={{
              fontSize: '0.7rem',
              fontWeight: 400,
              color: 'rgba(255,255,255,0.35)',
            }}
          >
            /{dailyLimitToday}
          </span>
        </div>
        <div
          style={{
            fontSize: '0.62rem',
            color: '#38bdf8',
            whiteSpace: 'nowrap',
          }}
          title={`Cota de hoje com variação anti-robô (base ${baseLimit}): ${dailyLimitToday} msgs`}
        >
          🎲 Hoje (±10)
        </div>
      </div>

      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            fontSize: '1.05rem',
            fontWeight: 800,
            color: coldRemaining > 0 ? '#38bdf8' : '#6b7280',
          }}
        >
          +{coldRemaining}
        </div>
        <div
          style={{
            fontSize: '0.62rem',
            color: 'rgba(255,255,255,0.35)',
            whiteSpace: 'nowrap',
          }}
          title="Capacidade segura livre hoje para disparos frios em campanhas."
        >
          ❄️ Frias Livres
        </div>
      </div>

      <button
        className="btn btn-secondary"
        style={{
          padding: '0.4rem 0.65rem',
          fontSize: '0.76rem',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
        }}
        onClick={onEditCapacity}
        title="Ajustar capacidade base diária (ex: 200, 250, 300...) e ver jitter diário"
      >
        <Sliders size={13} />
        <span>Limites</span>
      </button>

      <button
        className="btn btn-primary"
        style={{
          padding: '0.4rem 0.75rem',
          fontSize: '0.78rem',
          background: 'linear-gradient(135deg, #10b981, #059669)',
          border: 'none',
          borderRadius: '8px',
          color: '#fff',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          cursor: 'pointer',
        }}
        onClick={onNewCampaign}
        title="Adicionar nova conversa de aquecimento para este chip"
      >
        <Plus size={13} />
        <span>+ Conversa</span>
      </button>
    </div>
  );
}
