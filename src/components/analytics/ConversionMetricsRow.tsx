'use client';

import React from 'react';
import { Award, MessageSquare, Sparkles } from 'lucide-react';
import type { ConversionMetricsSummary } from '@/lib/conversion-metrics';
import { formatPct } from './analytics-types';

function ConversionHighlightCard({
  label,
  value,
  subtext,
  accent,
  rgb,
  icon: Icon,
}: {
  label: string;
  value: string;
  subtext: string;
  accent: string;
  rgb: string;
  icon: React.ComponentType<{ size?: number }>;
}) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '1.35rem',
        borderLeft: `4px solid ${accent}`,
        background: `linear-gradient(135deg, rgba(${rgb}, 0.08) 0%, rgba(255, 255, 255, 0.02) 100%)`,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '0.55rem',
        }}
      >
        <span
          style={{
            fontSize: '0.82rem',
            fontWeight: 600,
            color: 'var(--text-secondary)',
          }}
        >
          {label}
        </span>
        <div
          style={{
            padding: '0.42rem',
            borderRadius: '10px',
            background: `rgba(${rgb}, 0.16)`,
            color: accent,
          }}
        >
          <Icon size={18} />
        </div>
      </div>
      <div
        style={{
          fontSize: '1.9rem',
          fontWeight: 700,
          color: 'var(--text-primary)',
          lineHeight: 1.15,
          marginBottom: '0.35rem',
        }}
      >
        {value}
      </div>
      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        {subtext}
      </div>
    </div>
  );
}

export function ConversionMetricsRow({
  conversion,
}: {
  conversion: ConversionMetricsSummary;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '1.25rem',
        marginBottom: '1.5rem',
      }}
    >
      <ConversionHighlightCard
        label="Respostas nos Disparos"
        value={conversion.dispatchReplies.toLocaleString('pt-BR')}
        subtext={`${formatPct(conversion.dispatchReplyRate)} de ${conversion.dispatchContactsReached.toLocaleString('pt-BR')} contatos (${conversion.dispatchHookReplies} saudação · ${conversion.dispatchMainReplies} principal)`}
        accent="#3b82f6"
        rgb="59, 130, 246"
        icon={MessageSquare}
      />
      <ConversionHighlightCard
        label="Testes Grátis Gerados"
        value={conversion.trialsGenerated.toLocaleString('pt-BR')}
        subtext={`${conversion.trialsFromDispatches.toLocaleString('pt-BR')} vindos dos disparos`}
        accent="#a855f7"
        rgb="168, 85, 247"
        icon={Sparkles}
      />
      <ConversionHighlightCard
        label="Viraram Clientes"
        value={conversion.clientsConverted.toLocaleString('pt-BR')}
        subtext={`${conversion.clientsFromTrials.toLocaleString('pt-BR')} de testes grátis (${formatPct(conversion.trialToClientRate)} conv.) · ${conversion.clientsFromDispatches.toLocaleString('pt-BR')} dos disparos`}
        accent="#10b981"
        rgb="16, 185, 129"
        icon={Award}
      />
    </div>
  );
}
