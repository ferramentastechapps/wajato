'use client';

import React from 'react';
import { Activity, ChevronRight, History } from 'lucide-react';
import {
  MAX_DAILY,
  type Instance,
  type LatestChipDisconnection,
} from './connections-types';
import { formatDateTimeBRT, formatRelativeTime } from './alert-modal-helpers';
import { formatAvgInterval } from './DisconnectionAnalysisRow';

function ConnectedDisconnectionBanner({
  latest,
  onClick,
}: {
  latest: LatestChipDisconnection;
  onClick: () => void;
}) {
  const dropLabel = latest.totalDisconnections === 1 ? 'queda' : 'quedas';
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.5rem',
        padding: '0.45rem 0.65rem',
        borderRadius: '8px',
        background: 'rgba(245, 158, 11, 0.06)',
        border: '1px solid rgba(245, 158, 11, 0.18)',
        color: '#fcd34d',
        fontSize: '0.7rem',
        cursor: 'pointer',
        textAlign: 'left',
      }}
      title="Ver histórico de desconexões e disparos deste chip"
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <History size={13} />
        <span>
          Última queda:{' '}
          <strong>
            {latest.messagesSentToday}/{latest.dailyLimit}
          </strong>{' '}
          msgs no dia ({latest.totalDisconnections} {dropLabel})
        </span>
      </span>
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '2px',
          fontSize: '0.66rem',
          color: 'rgba(255,255,255,0.65)',
        }}
      >
        Ver
        <ChevronRight size={12} />
      </span>
    </button>
  );
}

function LatestDropDetails({
  latest,
  onOpenHistory,
}: {
  latest: LatestChipDisconnection;
  onOpenHistory: () => void;
}) {
  const dropLabel = latest.totalDisconnections === 1 ? 'queda' : 'quedas';
  return (
    <div
      style={{
        paddingTop: '0.4rem',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.35rem',
        fontSize: '0.68rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '0.5rem',
          color: 'rgba(255,255,255,0.7)',
        }}
      >
        <span>
          Última queda:{' '}
          <strong>{formatDateTimeBRT(latest.disconnectedAt)}</strong>
        </span>
        <span style={{ color: 'rgba(255,255,255,0.45)' }}>
          {formatRelativeTime(latest.disconnectedAt)}
        </span>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '0.35rem',
        }}
      >
        <div
          style={{
            padding: '0.35rem 0.45rem',
            borderRadius: '6px',
            background: 'rgba(0,0,0,0.22)',
          }}
        >
          <div style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.45)' }}>
            No dia da queda
          </div>
          <div style={{ fontWeight: 700, color: '#fca5a5' }}>
            {latest.messagesSentToday}/{latest.dailyLimit}
          </div>
        </div>
        <div
          style={{
            padding: '0.35rem 0.45rem',
            borderRadius: '6px',
            background: 'rgba(0,0,0,0.22)',
          }}
        >
          <div style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.45)' }}>
            Na semana
          </div>
          <div style={{ fontWeight: 700, color: 'white' }}>
            {latest.messagesSentWeek} msgs
          </div>
        </div>
        <div
          style={{
            padding: '0.35rem 0.45rem',
            borderRadius: '6px',
            background: 'rgba(0,0,0,0.22)',
          }}
        >
          <div style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.45)' }}>
            Intervalo / Saúde
          </div>
          <div style={{ fontWeight: 700, color: '#fcd34d' }}>
            {formatAvgInterval(latest.averageSendIntervalSeconds)} •{' '}
            {latest.healthScore}%
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onOpenHistory}
        style={{
          marginTop: '0.15rem',
          background: 'rgba(239, 68, 68, 0.14)',
          border: '1px solid rgba(239, 68, 68, 0.28)',
          borderRadius: '6px',
          color: '#fecaca',
          fontSize: '0.68rem',
          fontWeight: 600,
          padding: '0.32rem 0.55rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.35rem',
        }}
      >
        <History size={12} />
        Ver histórico completo ({latest.totalDisconnections} {dropLabel})
      </button>
    </div>
  );
}

export function InstanceDisconnectionSummary({
  inst,
  variant,
  onOpenHistory,
}: {
  inst: Instance;
  variant: 'disconnected' | 'connected';
  onOpenHistory: (instanceName: string) => void;
}) {
  const latest = inst.latestDisconnection ?? null;
  if (variant === 'connected') {
    return latest ? (
      <ConnectedDisconnectionBanner
        latest={latest}
        onClick={() => onOpenHistory(inst.name)}
      />
    ) : null;
  }

  const totalCap = inst.dailyLimitToday || inst.maxDailyLimit || MAX_DAILY;
  const campaignCap = inst.campaignDailyLimit ?? totalCap;
  const warmupCap = inst.warmupDailyLimit ?? 100;

  return (
    <div
      style={{
        marginTop: '0.75rem',
        padding: '0.65rem 0.75rem',
        borderRadius: '8px',
        background: latest
          ? 'rgba(239, 68, 68, 0.06)'
          : 'rgba(255, 255, 255, 0.025)',
        border: latest
          ? '1px solid rgba(239, 68, 68, 0.22)'
          : '1px solid rgba(255, 255, 255, 0.07)',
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
          fontSize: '0.7rem',
        }}
      >
        <span
          style={{
            fontWeight: 700,
            color: latest ? '#fca5a5' : 'rgba(255,255,255,0.75)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          <Activity size={13} color={latest ? '#ef4444' : '#94a3b8'} />
          Disparos e Análise de Queda
        </span>
        <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.66rem' }}>
          Hoje:{' '}
          <strong style={{ color: 'white' }}>
            {inst.dailyMsgCount}/{totalCap}
          </strong>
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.4rem 0.75rem',
          fontSize: '0.66rem',
          color: 'rgba(255,255,255,0.6)',
        }}
      >
        <span>
          🚀 Campanha:{' '}
          <strong style={{ color: '#c7d2fe' }}>
            {inst.campaignDailyMsgCount ?? 0}/{campaignCap}
          </strong>
        </span>
        <span>
          🔥 Aquec.:{' '}
          <strong style={{ color: '#fdba74' }}>
            {inst.warmupDailyMsgCount ?? 0}/{warmupCap}
          </strong>
        </span>
      </div>

      {latest ? (
        <LatestDropDetails
          latest={latest}
          onOpenHistory={() => onOpenHistory(inst.name)}
        />
      ) : (
        <div style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.45)' }}>
          Nenhuma análise de desconexão registrada para este chip ainda.
        </div>
      )}
    </div>
  );
}
