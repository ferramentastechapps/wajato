'use client';

import React from 'react';
import { Clock, RotateCw } from 'lucide-react';
import WarmupHeatGauge from './WarmupHeatGauge';
import {
  STATUS_CONFIG,
  TYPE_ICONS,
  type WarmupPool,
} from './warmup-page-types';
import { WarmupPoolActions } from './WarmupPoolActions';

export function WarmupPoolCard({
  pool,
  isLoading,
  onSelectPool,
  onQuickAction,
  onDeletePool,
}: {
  pool: WarmupPool;
  isLoading: boolean;
  onSelectPool: (id: string) => void;
  onQuickAction: (id: string, action: 'pause' | 'resume' | 'stop') => void;
  onDeletePool: (id: string) => void;
}) {
  const statusCfg = STATUS_CONFIG[pool.status] || STATUS_CONFIG.STOPPED;
  const progressPct = Math.min(
    100,
    (pool.msgsSentToday / Math.max(1, pool.targetMsgsToday)) * 100
  );
  const dayProgressPct = Math.min(
    100,
    (pool.currentDay / Math.max(1, pool.totalDays)) * 100
  );
  const typeBreakdown = pool.stats?.messageTypeBreakdown || {};

  return (
    <div
      className="card"
      style={{
        padding: 0,
        overflow: 'hidden',
        border:
          pool.status === 'RUNNING'
            ? '1px solid rgba(59,130,246,0.3)'
            : '1px solid rgba(255,255,255,0.06)',
        transition: 'transform 0.2s',
        cursor: 'default',
      }}
    >
      <div
        style={{
          padding: '1rem 1rem 0.75rem',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '0.25rem',
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: statusCfg.dot,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                color: statusCfg.color,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              {statusCfg.label}
            </span>
            {pool.continuousMode && (
              <span
                style={{
                  fontSize: '0.62rem',
                  background: 'rgba(59, 130, 246, 0.12)',
                  color: '#60a5fa',
                  padding: '1px 5px',
                  borderRadius: '4px',
                  border: '1px solid rgba(59, 130, 246, 0.25)',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '2px',
                }}
                title="Modo Contínuo Ativo"
              >
                <RotateCw size={9} /> Contínuo
              </span>
            )}
          </div>
          <div
            style={{
              fontWeight: 700,
              fontSize: '0.95rem',
              color: 'white',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {pool.name}
          </div>
          <div
            style={{
              fontSize: '0.72rem',
              color: 'rgba(255,255,255,0.4)',
              marginTop: '2px',
            }}
          >
            👥 {pool.instanceNames.length} chips participando
          </div>
        </div>

        <WarmupHeatGauge score={pool.heatScore} size={70} />
      </div>

      <div style={{ padding: '0.75rem 1rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.3rem',
          }}
        >
          <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)' }}>
            Progresso do grupo
          </span>
          <span
            style={{
              fontSize: '0.72rem',
              color: 'rgba(255,255,255,0.7)',
              fontWeight: 600,
            }}
          >
            Dia {Math.min(pool.currentDay, pool.totalDays)} / {pool.totalDays}
          </span>
        </div>
        <div
          style={{
            height: 5,
            background: 'rgba(255,255,255,0.08)',
            borderRadius: 3,
            marginBottom: '0.75rem',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${dayProgressPct}%`,
              background: 'linear-gradient(90deg, #3b82f6, #06b6d4)',
              borderRadius: 3,
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.3rem',
          }}
        >
          <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)' }}>
            Mensagens trocadas hoje
          </span>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              color:
                pool.msgsSentToday >= pool.targetMsgsToday
                  ? '#10b981'
                  : 'white',
            }}
          >
            {pool.msgsSentToday} / {pool.targetMsgsToday}
          </span>
        </div>
        <div
          style={{
            height: 5,
            background: 'rgba(255,255,255,0.08)',
            borderRadius: 3,
            marginBottom: '0.75rem',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progressPct}%`,
              background:
                progressPct >= 100
                  ? '#10b981'
                  : 'linear-gradient(90deg, #10b981, #34d399)',
              borderRadius: 3,
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.6rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.7rem',
              color: 'rgba(255,255,255,0.4)',
            }}
          >
            <Clock size={12} />
            <span>
              {pool.startHour}h – {pool.endHour}h
            </span>
          </div>
          <div style={{ display: 'flex', gap: '0.25rem', fontSize: '0.75rem' }}>
            {Object.entries(typeBreakdown).map(([type, count]) => (
              <span
                key={type}
                title={`${type}: ${count}`}
                style={{ cursor: 'default' }}
              >
                {TYPE_ICONS[type] || '💬'}
              </span>
            ))}
          </div>
        </div>

        <div
          style={{
            padding: '0.2rem',
            background: 'rgba(255,255,255,0.02)',
            borderRadius: '6px',
            fontSize: '0.7rem',
            color: 'rgba(255,255,255,0.4)',
            textAlign: 'center',
          }}
        >
          Integrantes: {pool.instanceNames.join(', ')}
        </div>

        {pool.stats?.lastMessage && (
          <div
            style={{
              marginTop: '0.6rem',
              padding: '0.5rem 0.75rem',
              background: 'rgba(255,255,255,0.04)',
              borderRadius: '8px',
              borderLeft: '3px solid #3b82f6',
            }}
          >
            <div
              style={{
                fontSize: '0.65rem',
                color: 'rgba(255,255,255,0.3)',
                marginBottom: '2px',
              }}
            >
              Conversa ativa • {pool.stats.lastMessage.from} ➔{' '}
              {pool.stats.lastMessage.to}
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.7)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {TYPE_ICONS[pool.stats.lastMessage.type] || ''}{' '}
              {pool.stats.lastMessage.text}
            </div>
          </div>
        )}
      </div>

      <WarmupPoolActions
        pool={pool}
        isLoading={isLoading}
        onSelectPool={onSelectPool}
        onQuickAction={onQuickAction}
        onDeletePool={onDeletePool}
      />
    </div>
  );
}
