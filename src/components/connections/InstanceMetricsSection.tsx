'use client';

import React from 'react';
import { Flame } from 'lucide-react';
import { MAX_DAILY, MAX_HOURLY, type Instance } from './connections-types';
import {
  getEffectiveWarmupPct,
  isInstanceMatured,
} from './connections-filters';
import { DailyLimitsBox } from './DailyLimitsBox';
import { InstanceMetricCards } from './InstanceMetricCards';
import { UnrepliedProtectionBox } from './UnrepliedProtectionBox';

function LimitBar({
  value,
  max,
  label,
  color,
}: {
  value: number;
  max: number;
  label: string;
  color: string;
}) {
  const pct = Math.min(100, (value / max) * 100);
  const isDanger = pct >= 90;
  const isWarning = pct > 75;
  const barColor = isDanger ? '#ef4444' : isWarning ? '#f59e0b' : color;
  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: 3,
        }}
      >
        <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.4)' }}>
          {label}
        </span>
        <span
          style={{
            fontSize: '0.7rem',
            fontWeight: 700,
            color: isDanger
              ? '#ef4444'
              : isWarning
                ? '#f59e0b'
                : 'rgba(255,255,255,0.6)',
          }}
        >
          {value}/{max}
        </span>
      </div>
      <div
        style={{
          height: 4,
          background: 'rgba(255,255,255,0.08)',
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: barColor,
            borderRadius: 2,
            transition: 'width 0.6s ease',
          }}
        />
      </div>
    </div>
  );
}

export function InstanceMetricsSection({
  inst,
  actionLoading,
  onUpdateProxy,
  onSavedProtection,
}: {
  inst: Instance;
  actionLoading: string | null;
  onUpdateProxy: (name: string, rawProxy: string) => Promise<boolean>;
  onSavedProtection: () => Promise<void>;
}) {
  const matured = isInstanceMatured(inst);
  const warmupPct = getEffectiveWarmupPct(inst);

  const totalDailyMax = inst.dailyLimitToday || inst.maxDailyLimit || MAX_DAILY;
  const campaignDailyMax = inst.campaignDailyLimit ?? MAX_DAILY;
  const warmupDailyMax = inst.warmupDailyLimit ?? 100;

  return (
    <>
      <LimitBar
        value={inst.dailyMsgCount || 0}
        max={totalDailyMax}
        label="📤 Mensagens Hoje (Total)"
        color="#3b82f6"
      />
      <LimitBar
        value={inst.campaignDailyMsgCount || 0}
        max={campaignDailyMax}
        label="🚀 Disparos Hoje (Campanhas)"
        color="#6366f1"
      />
      <LimitBar
        value={inst.warmupDailyMsgCount || 0}
        max={warmupDailyMax}
        label="🔥 Aquecimento Hoje"
        color="#f97316"
      />
      <LimitBar
        value={inst.hourlyMsgCount || 0}
        max={MAX_HOURLY}
        label="⏱️ Última Hora (sliding)"
        color="#10b981"
      />

      {inst.unrepliedBlockEnabled && (
        <LimitBar
          value={inst.unrepliedMsgCount || 0}
          max={inst.maxUnrepliedLimit || 20}
          label="⚠️ Disparos Sem Resposta (outbound)"
          color="#f59e0b"
        />
      )}

      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.68rem',
            marginBottom: 3,
          }}
        >
          <span
            style={{
              color: 'rgba(255,255,255,0.4)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Flame size={11} color={matured ? '#10b981' : '#f59e0b'} />{' '}
            Aquecimento
          </span>
          <strong
            style={{
              color: matured ? '#10b981' : '#f59e0b',
            }}
          >
            {warmupPct}%
          </strong>
        </div>
        <div
          style={{
            height: 4,
            background: 'rgba(255,255,255,0.08)',
            borderRadius: 2,
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${warmupPct}%`,
              background: matured
                ? 'linear-gradient(90deg, #10b981, #059669)'
                : 'linear-gradient(90deg, #f59e0b, #ef4444)',
              borderRadius: 2,
              transition: 'width 0.6s ease',
            }}
          />
        </div>
      </div>

      <InstanceMetricCards
        inst={inst}
        actionLoading={actionLoading}
        onUpdateProxy={onUpdateProxy}
      />
      <DailyLimitsBox inst={inst} onSaved={onSavedProtection} />
      <UnrepliedProtectionBox
        inst={inst}
        onSavedProtection={onSavedProtection}
      />
    </>
  );
}
