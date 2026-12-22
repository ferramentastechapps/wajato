'use client';

import React from 'react';
import { Activity } from 'lucide-react';
import type { ChipHealthEvent } from '@/lib/chip-protection-telemetry';
import type {
  HistoricalFailureSample,
  InstanceAlertDiagnostics,
} from '@/lib/whatsapp/alert-diagnostics-types';
import type { Instance } from './connections-types';
import { formatDateTimeBRT } from './alert-modal-helpers';

function getEventDeltaLabel(ev: ChipHealthEvent): string {
  if (ev.delta !== 0) {
    const sign = ev.delta > 0 ? '+' : '';
    return `${sign}${ev.delta}% (${ev.previousScore}% → ${ev.newScore}%)`;
  }
  return ev.type === 'UNREPLIED_PAUSE'
    ? 'Pausado por falta de resposta'
    : 'Evento registrado';
}

function HealthEventsList({ events }: { events: ChipHealthEvent[] }) {
  if (events.length === 0) return null;
  return (
    <div
      style={{
        padding: '0.75rem',
        borderRadius: '8px',
        background: 'rgba(255,255,255,0.025)',
        border: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      <div
        style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          color: 'rgba(255,255,255,0.8)',
          marginBottom: '0.5rem',
        }}
      >
        Histórico de eventos de saúde
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem',
          maxHeight: '190px',
          overflowY: 'auto',
        }}
      >
        {events.map((ev) => {
          const deltaColor =
            ev.delta < 0 ? '#ef4444' : ev.delta > 0 ? '#10b981' : '#f59e0b';
          return (
            <div
              key={ev.id}
              style={{
                padding: '0.45rem 0.6rem',
                borderRadius: '6px',
                background: 'rgba(0,0,0,0.22)',
                borderLeft: `3px solid ${deltaColor}`,
                fontSize: '0.71rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  marginBottom: '2px',
                }}
              >
                <span style={{ fontWeight: 700, color: deltaColor }}>
                  {getEventDeltaLabel(ev)}
                </span>
                <span style={{ color: 'rgba(255,255,255,0.45)' }}>
                  {formatDateTimeBRT(ev.timestamp)}
                </span>
              </div>
              <div style={{ color: 'rgba(255,255,255,0.72)' }}>{ev.reason}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HistoricalFailuresList({
  failures,
}: {
  failures: HistoricalFailureSample[];
}) {
  if (failures.length === 0) return null;
  return (
    <div
      style={{
        padding: '0.75rem',
        borderRadius: '8px',
        background: 'rgba(255,255,255,0.025)',
        border: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      <div
        style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          color: 'rgba(255,255,255,0.8)',
          marginBottom: '0.5rem',
        }}
      >
        Falhas de envio registradas no banco ({failures.length})
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem',
          maxHeight: '190px',
          overflowY: 'auto',
        }}
      >
        {failures.map((f) => (
          <div
            key={f.id}
            style={{
              padding: '0.45rem 0.6rem',
              borderRadius: '6px',
              background: 'rgba(0,0,0,0.22)',
              borderLeft: '3px solid #ef4444',
              fontSize: '0.71rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: '0.5rem',
                marginBottom: '2px',
              }}
            >
              <span style={{ fontWeight: 700, color: '#fca5a5' }}>
                {f.source}
                {f.campaignName ? ` • ${f.campaignName}` : ''}
                {f.target ? ` (${f.target})` : ''}
              </span>
              <span style={{ color: 'rgba(255,255,255,0.45)' }}>
                {formatDateTimeBRT(f.timestamp)}
              </span>
            </div>
            <div style={{ color: 'rgba(255,255,255,0.72)' }}>{f.reason}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function HealthScoreCard({
  score,
  summaryReason,
}: {
  score: number;
  summaryReason: string;
}) {
  const pointsLost = Math.max(0, 100 - score);
  const color = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444';

  return (
    <div
      style={{
        padding: '0.75rem',
        borderRadius: '8px',
        background: `${color}10`,
        border: `1px solid ${color}30`,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '0.45rem',
        }}
      >
        <span
          style={{
            fontSize: '0.78rem',
            fontWeight: 700,
            color,
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
          }}
        >
          <Activity size={14} />
          Pontuação de Saúde: {score}%
        </span>
        <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.6)' }}>
          {pointsLost > 0
            ? `-${pointsLost} pts abaixo de 100%`
            : '100% íntegro'}
        </span>
      </div>

      <div
        style={{
          height: 6,
          background: 'rgba(255,255,255,0.08)',
          borderRadius: 4,
          overflow: 'hidden',
          marginBottom: '0.5rem',
        }}
      >
        <div
          style={{
            width: `${Math.min(100, Math.max(0, score))}%`,
            height: '100%',
            background: color,
            borderRadius: 4,
          }}
        />
      </div>

      <div
        style={{
          fontSize: '0.72rem',
          color: 'rgba(255,255,255,0.75)',
          lineHeight: 1.45,
        }}
      >
        {summaryReason}
      </div>
    </div>
  );
}

export function HealthDiagnosticsSection({
  diagnostics,
  instance,
}: {
  diagnostics: InstanceAlertDiagnostics | null;
  instance?: Instance;
}) {
  const score =
    diagnostics?.healthDetails.healthScore ?? instance?.healthScore ?? 0;
  const summaryReason =
    diagnostics?.healthDetails.summaryReason ||
    'Carregando motivo detalhado da degradação...';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <HealthScoreCard score={score} summaryReason={summaryReason} />

      <HealthEventsList events={diagnostics?.healthDetails.events ?? []} />
      <HistoricalFailuresList
        failures={diagnostics?.healthDetails.historicalFailures ?? []}
      />

      <div
        style={{
          fontSize: '0.7rem',
          color: 'rgba(255,255,255,0.5)',
          padding: '0.5rem 0.65rem',
          borderRadius: '6px',
          background: 'rgba(255,255,255,0.03)',
        }}
      >
        Regra da saúde: falha comum tira <strong>-3%</strong>, instabilidade de
        rede tira <strong>-1%</strong>, desconexão/401 tira{' '}
        <strong>-20%</strong>, e cada envio com sucesso recupera{' '}
        <strong>+1%</strong>.
      </div>
    </div>
  );
}
