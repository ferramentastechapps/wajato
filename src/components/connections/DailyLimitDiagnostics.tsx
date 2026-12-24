'use client';

import React from 'react';
import { Clock } from 'lucide-react';
import type { InstanceAlertDiagnostics } from '@/lib/whatsapp/alert-diagnostics-types';
import type { Instance } from './connections-types';
import {
  formatDateTimeBRT,
  formatRelativeTime,
  getPauseSourceBadge,
} from './alert-modal-helpers';
import { RecentOutboundList } from './PauseAlertDiagnostics';

function getDailyLimitNumbers(
  diagnostics: InstanceAlertDiagnostics | null,
  instance?: Instance
) {
  const inst = diagnostics?.instance;
  const dailyLimit = inst?.dailyLimitToday ?? instance?.dailyLimitToday ?? 200;
  return {
    campaignCount:
      inst?.campaignDailyMsgCount ?? instance?.campaignDailyMsgCount ?? 0,
    campaignLimit:
      inst?.campaignDailyLimit ?? instance?.campaignDailyLimit ?? dailyLimit,
    dailyCount: inst?.dailyMsgCount ?? instance?.dailyMsgCount ?? 0,
    dailyLimit,
    hourlyCount: inst?.hourlyMsgCount ?? instance?.hourlyMsgCount ?? 0,
  };
}

export function DailyLimitReachedDiagnosticsSection({
  diagnostics,
  instance,
  fallbackPausedAt,
}: {
  diagnostics: InstanceAlertDiagnostics | null;
  instance?: Instance;
  fallbackPausedAt?: string | null;
}) {
  const details = diagnostics?.dailyLimitDetails;
  const pausedAt = details?.pausedAt ?? fallbackPausedAt ?? null;
  const sourceBadge = getPauseSourceBadge(details?.pausedAtSource ?? null);
  const metrics = getDailyLimitNumbers(diagnostics, instance);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '0.6rem',
        }}
      >
        <div
          style={{
            padding: '0.75rem',
            borderRadius: '8px',
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
          }}
        >
          <div
            style={{
              fontSize: '0.68rem',
              color: 'rgba(255,255,255,0.55)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              marginBottom: '4px',
            }}
          >
            <Clock size={12} color="#ef4444" />
            Pausado às (BRT)
          </div>
          <div
            style={{ fontSize: '0.92rem', fontWeight: 800, color: '#fca5a5' }}
          >
            {pausedAt ? formatDateTimeBRT(pausedAt) : 'Calculando...'}
          </div>
          {pausedAt && (
            <div
              style={{
                fontSize: '0.68rem',
                color: 'rgba(255,255,255,0.5)',
                marginTop: '2px',
              }}
            >
              {formatRelativeTime(pausedAt)}
              {sourceBadge ? ` • ${sourceBadge}` : ''}
            </div>
          )}
        </div>

        <div
          style={{
            padding: '0.75rem',
            borderRadius: '8px',
            background: 'rgba(239, 68, 68, 0.06)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
          }}
        >
          <div
            style={{
              fontSize: '0.68rem',
              color: 'rgba(255,255,255,0.55)',
              marginBottom: '4px',
            }}
          >
            Disparos Hoje (Campanhas)
          </div>
          <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'white' }}>
            {metrics.campaignCount} / {metrics.campaignLimit}
          </div>
          <div
            style={{
              fontSize: '0.68rem',
              color: 'rgba(255,255,255,0.45)',
              marginTop: '2px',
            }}
          >
            Total hoje: {metrics.dailyCount}/{metrics.dailyLimit} • 1h:{' '}
            {metrics.hourlyCount}/60
          </div>
        </div>
      </div>

      <RecentOutboundList
        items={diagnostics?.pauseDetails.recentOutbound ?? []}
      />
    </div>
  );
}
