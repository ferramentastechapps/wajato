'use client';

import React from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import type {
  InstanceAlertDiagnostics,
  OutboundSendSample,
} from '@/lib/whatsapp/alert-diagnostics-types';
import type { Instance } from './connections-types';
import {
  formatDateTimeBRT,
  formatRelativeTime,
  getPauseSourceBadge,
} from './alert-modal-helpers';

export function RecentOutboundList({ items }: { items: OutboundSendSample[] }) {
  if (items.length === 0) return null;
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
          color: 'rgba(255,255,255,0.75)',
          marginBottom: '0.5rem',
        }}
      >
        Últimos disparos registrados neste chip
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.35rem',
          maxHeight: '160px',
          overflowY: 'auto',
        }}
      >
        {items.map((item, idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              fontSize: '0.71rem',
              padding: '0.35rem 0.5rem',
              borderRadius: '6px',
              background: 'rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                minWidth: 0,
              }}
            >
              <span
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: '4px',
                  background: 'rgba(59,130,246,0.14)',
                  color: '#93c5fd',
                  flexShrink: 0,
                }}
              >
                {item.channel}
              </span>
              <span
                style={{
                  color: 'rgba(255,255,255,0.8)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.target}
              </span>
            </div>
            <span
              style={{
                color: 'rgba(255,255,255,0.5)',
                fontSize: '0.67rem',
                flexShrink: 0,
              }}
            >
              {formatDateTimeBRT(item.timestamp)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PauseSummaryCards({
  pausedAt,
  sourceBadge,
  unrepliedCount,
  maxLimit,
  lastReplyText,
}: {
  pausedAt: string | null;
  sourceBadge: string;
  unrepliedCount: number;
  maxLimit: number;
  lastReplyText: string;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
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
        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#fca5a5' }}>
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
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div
          style={{
            fontSize: '0.68rem',
            color: 'rgba(255,255,255,0.55)',
            marginBottom: '4px',
          }}
        >
          Mensagens consecutivas sem resposta
        </div>
        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'white' }}>
          {unrepliedCount} / {maxLimit}
        </div>
        <div
          style={{
            fontSize: '0.68rem',
            color: 'rgba(255,255,255,0.45)',
            marginTop: '2px',
          }}
        >
          Última resposta: {lastReplyText}
        </div>
      </div>
    </div>
  );
}

export function PauseDiagnosticsSection({
  diagnostics,
  instance,
  resetting,
  resetMessage,
  onResetCounter,
}: {
  diagnostics: InstanceAlertDiagnostics | null;
  instance?: Instance;
  resetting: boolean;
  resetMessage: string | null;
  onResetCounter: () => Promise<void>;
}) {
  const pause = diagnostics?.pauseDetails;
  const instData = diagnostics?.instance;
  const unrepliedCount =
    instData?.unrepliedMsgCount ?? instance?.unrepliedMsgCount ?? 0;
  const maxLimit =
    instData?.maxUnrepliedLimit ?? instance?.maxUnrepliedLimit ?? 20;
  const pausedAt = pause?.pausedAt ?? null;
  const sourceBadge = getPauseSourceBadge(pause?.pausedAtSource ?? null);
  const lastReplyText = pause?.lastInboundAt
    ? `${formatDateTimeBRT(pause.lastInboundAt)} (${formatRelativeTime(pause.lastInboundAt)})`
    : 'Nenhuma recente registrada';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <PauseSummaryCards
        pausedAt={pausedAt}
        sourceBadge={sourceBadge}
        unrepliedCount={unrepliedCount}
        maxLimit={maxLimit}
        lastReplyText={lastReplyText}
      />

      <RecentOutboundList items={pause?.recentOutbound ?? []} />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}
      >
        {resetMessage && (
          <span style={{ fontSize: '0.74rem', color: '#6ee7b7' }}>
            {resetMessage}
          </span>
        )}
        <button
          type="button"
          className="btn btn-primary"
          onClick={onResetCounter}
          disabled={resetting}
          style={{
            marginLeft: 'auto',
            fontSize: '0.76rem',
            padding: '0.45rem 0.85rem',
          }}
        >
          <RefreshCw size={13} className={resetting ? 'spin' : ''} />
          {resetting ? 'Reativando...' : 'Zerar contador e reativar chip agora'}
        </button>
      </div>
    </div>
  );
}
