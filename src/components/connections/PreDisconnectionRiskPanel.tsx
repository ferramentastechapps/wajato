'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ChipPreDisconnectionAssessment } from '@/lib/chip-disconnection-predictor';

const LEVEL_STYLE: Record<
  ChipPreDisconnectionAssessment['riskLevel'],
  { label: string; bg: string; border: string; color: string }
> = {
  CRITICAL: {
    label: 'CRÍTICO',
    bg: 'rgba(239,68,68,0.14)',
    border: 'rgba(239,68,68,0.4)',
    color: '#fca5a5',
  },
  HIGH: {
    label: 'ALTO',
    bg: 'rgba(249,115,22,0.14)',
    border: 'rgba(249,115,22,0.4)',
    color: '#fdba74',
  },
  MEDIUM: {
    label: 'MÉDIO',
    bg: 'rgba(245,158,11,0.1)',
    border: 'rgba(245,158,11,0.3)',
    color: '#fcd34d',
  },
  LOW: {
    label: 'BAIXO',
    bg: 'rgba(16,185,129,0.08)',
    border: 'rgba(16,185,129,0.25)',
    color: '#6ee7b7',
  },
};

export function PreDisconnectionRiskPanel({
  risks,
}: {
  risks?: ChipPreDisconnectionAssessment[];
}) {
  if (!risks || risks.length === 0) return null;

  const elevated = risks.filter((r) => r.riskLevel !== 'LOW');
  if (elevated.length === 0) {
    return (
      <div
        style={{
          padding: '0.55rem 0.75rem',
          borderRadius: '8px',
          background: 'rgba(16,185,129,0.08)',
          border: '1px solid rgba(16,185,129,0.22)',
          fontSize: '0.73rem',
          color: '#6ee7b7',
        }}
      >
        Radar preventivo ativo: todos os {risks.length} chips conectados estão
        com risco baixo de desconexão agora.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          fontSize: '0.74rem',
          fontWeight: 700,
          color: '#fdba74',
        }}
      >
        <AlertTriangle size={14} />
        Radar Preventivo (alertas no WhatsApp antes de cair)
      </div>
      {elevated.map((item) => {
        const badge = LEVEL_STYLE[item.riskLevel];
        return (
          <div
            key={item.instanceName}
            style={{
              padding: '0.6rem 0.75rem',
              borderRadius: '8px',
              background: badge.bg,
              border: `1px solid ${badge.border}`,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.28rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                fontSize: '0.75rem',
                fontWeight: 700,
                color: '#fff',
              }}
            >
              <span>
                {item.profileName
                  ? `${item.profileName} (${item.instanceName})`
                  : item.instanceName}
              </span>
              <span style={{ color: badge.color }}>
                {badge.label} • {item.riskScore}/100
              </span>
            </div>
            <div
              style={{ fontSize: '0.69rem', color: 'rgba(255,255,255,0.75)' }}
            >
              {item.reasons.join(' • ')}
            </div>
            <div style={{ fontSize: '0.68rem', color: badge.color }}>
              Ação: {item.recommendedAction}
            </div>
          </div>
        );
      })}
    </div>
  );
}
