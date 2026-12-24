'use client';

import React from 'react';
import { Flame, Globe } from 'lucide-react';
import type { InstanceAlertDiagnostics } from '@/lib/whatsapp/alert-diagnostics-types';
import type { ProtectionAlertType } from '@/lib/whatsapp/instances-protection';
import type { Instance } from './connections-types';
import { DailyLimitReachedDiagnosticsSection } from './DailyLimitDiagnostics';

function LimitsDiagnosticsSection({
  dailyCount,
  dailyLimit,
  hourlyCount,
}: {
  dailyCount: number;
  dailyLimit: number;
  hourlyCount: number;
}) {
  return (
    <div
      style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}
    >
      <div
        style={{
          padding: '0.7rem',
          borderRadius: '8px',
          background: 'rgba(245,158,11,0.08)',
          border: '1px solid rgba(245,158,11,0.22)',
        }}
      >
        <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.55)' }}>
          Envios hoje (reseta 00:00 BRT)
        </div>
        <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#fcd34d' }}>
          {dailyCount} / {dailyLimit}
        </div>
      </div>
      <div
        style={{
          padding: '0.7rem',
          borderRadius: '8px',
          background: 'rgba(245,158,11,0.08)',
          border: '1px solid rgba(245,158,11,0.22)',
        }}
      >
        <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.55)' }}>
          Últimos 60 minutos (sliding)
        </div>
        <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#fcd34d' }}>
          {hourlyCount} / 60
        </div>
      </div>
    </div>
  );
}

function ColdChipDiagnosticsSection({
  warmupProgress,
  heatScore,
  distinctContacts,
}: {
  warmupProgress: number;
  heatScore: number;
  distinctContacts: number;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '0.5rem',
      }}
    >
      <div
        style={{
          padding: '0.65rem',
          borderRadius: '8px',
          background: 'rgba(59,130,246,0.08)',
          border: '1px solid rgba(59,130,246,0.2)',
        }}
      >
        <div style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.5)' }}>
          Aquecimento
        </div>
        <div
          style={{
            fontSize: '0.9rem',
            fontWeight: 800,
            color: '#93c5fd',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <Flame size={13} />
          {warmupProgress}%
        </div>
      </div>
      <div
        style={{
          padding: '0.65rem',
          borderRadius: '8px',
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.5)' }}>
          Heat Score
        </div>
        <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'white' }}>
          {heatScore}/100
        </div>
      </div>
      <div
        style={{
          padding: '0.65rem',
          borderRadius: '8px',
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.5)' }}>
          Contatos no ciclo
        </div>
        <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'white' }}>
          {distinctContacts}
        </div>
      </div>
    </div>
  );
}

export function OtherAlertDiagnosticsSection({
  type,
  diagnostics,
  instance,
  fallbackPausedAt,
}: {
  type: ProtectionAlertType;
  diagnostics: InstanceAlertDiagnostics | null;
  instance?: Instance;
  fallbackPausedAt?: string | null;
}) {
  if (type === 'DAILY_LIMIT_REACHED') {
    return (
      <DailyLimitReachedDiagnosticsSection
        diagnostics={diagnostics}
        instance={instance}
        fallbackPausedAt={fallbackPausedAt}
      />
    );
  }

  if (type === 'NO_PROXY') {
    return (
      <div
        style={{
          padding: '0.75rem',
          borderRadius: '8px',
          background: 'rgba(239,68,68,0.08)',
          border: '1px solid rgba(239,68,68,0.2)',
          fontSize: '0.75rem',
          color: 'rgba(255,255,255,0.8)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        <Globe size={16} color="#ef4444" />
        <span>
          Status atual: <strong>Sem proxy configurado</strong> (usando IP direto
          do servidor).
        </span>
      </div>
    );
  }

  if (type === 'DAILY_LIMIT_NEAR' || type === 'HOURLY_LIMIT_NEAR') {
    const inst = diagnostics?.instance;
    return (
      <LimitsDiagnosticsSection
        dailyCount={inst?.dailyMsgCount ?? instance?.dailyMsgCount ?? 0}
        dailyLimit={inst?.dailyLimitToday ?? 200}
        hourlyCount={inst?.hourlyMsgCount ?? instance?.hourlyMsgCount ?? 0}
      />
    );
  }

  const warmup = diagnostics?.warmupDetails;
  return (
    <ColdChipDiagnosticsSection
      warmupProgress={warmup?.warmupProgress ?? instance?.warmupProgress ?? 0}
      heatScore={warmup?.heatScore ?? instance?.heatScore ?? 0}
      distinctContacts={warmup?.distinctContacts ?? 0}
    />
  );
}
