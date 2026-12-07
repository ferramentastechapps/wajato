import React from 'react';
import { X, RefreshCw, Pause, Play, Trash2 } from 'lucide-react';

export interface WarmupPoolChatData {
  id: string;
  name: string;
  instanceNames: string[];
  status: string;
  currentDay: number;
  totalDays: number;
  msgsSentToday: number;
  targetMsgsToday: number;
  heatScore: number;
}

interface WarmupPoolChatHeaderProps {
  pool: WarmupPoolChatData | null;
  loading: boolean;
  actionLoading: boolean;
  onAction: (action: 'pause' | 'resume' | 'stop') => void;
  onDelete: () => void;
  onClose: () => void;
}

export function WarmupPoolChatHeader({
  pool,
  loading,
  actionLoading,
  onAction,
  onDelete,
  onClose,
}: WarmupPoolChatHeaderProps) {
  const statusColor =
    pool?.status === 'RUNNING'
      ? '#10b981'
      : pool?.status === 'PAUSED'
        ? '#f59e0b'
        : pool?.status === 'COMPLETED'
          ? '#3b82f6'
          : '#6b7280';

  return (
    <>
      <div
        style={{
          background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)',
          padding: '0.85rem 1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.1rem',
            flexShrink: 0,
          }}
        >
          👥
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: '0.9rem',
              color: 'white',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {pool?.name || 'Pool de Aquecimento'}
          </div>
          <div
            style={{
              fontSize: '0.7rem',
              color: 'rgba(255,255,255,0.7)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                background: statusColor,
                borderRadius: '50%',
                display: 'inline-block',
              }}
            />
            {pool?.status === 'RUNNING'
              ? 'Ativo'
              : pool?.status === 'PAUSED'
                ? 'Pausado'
                : pool?.status}
            {pool && ` • Dia ${pool.currentDay}/${pool.totalDays}`}
            {loading && (
              <RefreshCw
                size={10}
                style={{ animation: 'spin 1s linear infinite' }}
              />
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          {pool?.status === 'RUNNING' && (
            <button
              onClick={() => onAction('pause')}
              disabled={actionLoading}
              title="Pausar"
              style={{
                padding: '0.35rem',
                background: 'rgba(255,255,255,0.15)',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                color: 'white',
                display: 'flex',
              }}
            >
              <Pause size={16} />
            </button>
          )}
          {pool?.status === 'PAUSED' && (
            <button
              onClick={() => onAction('resume')}
              disabled={actionLoading}
              title="Retomar"
              style={{
                padding: '0.35rem',
                background: 'rgba(16,185,129,0.3)',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                color: 'white',
                display: 'flex',
              }}
            >
              <Play size={16} />
            </button>
          )}
          {(pool?.status === 'RUNNING' || pool?.status === 'PAUSED') && (
            <button
              onClick={() => onAction('stop')}
              disabled={actionLoading}
              title="Encerrar"
              style={{
                padding: '0.35rem',
                background: 'rgba(239,68,68,0.3)',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                color: 'white',
                display: 'flex',
              }}
            >
              <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>✗</span>
            </button>
          )}
          <button
            onClick={onDelete}
            disabled={actionLoading}
            title="Remover Pool"
            style={{
              padding: '0.35rem',
              background: 'rgba(239,68,68,0.2)',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              color: '#fca5a5',
              display: 'flex',
            }}
          >
            <Trash2 size={14} />
          </button>
          <button
            onClick={onClose}
            style={{
              padding: '0.35rem',
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              color: 'white',
              display: 'flex',
            }}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {pool && (
        <div
          style={{
            background: 'rgba(30,58,138,0.3)',
            padding: '0.5rem 1rem',
            display: 'flex',
            gap: '1.5rem',
            fontSize: '0.72rem',
            color: 'rgba(255,255,255,0.7)',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            flexShrink: 0,
          }}
        >
          <span>
            📊 Hoje:{' '}
            <strong style={{ color: 'white' }}>
              {pool.msgsSentToday}/{pool.targetMsgsToday}
            </strong>
          </span>
          <span>
            🔥 Heat:{' '}
            <strong style={{ color: '#f59e0b' }}>{pool.heatScore}/100</strong>
          </span>
          <span>
            👥 Integrantes:{' '}
            <strong style={{ color: 'white' }}>
              {pool.instanceNames.length} chips
            </strong>
          </span>
        </div>
      )}
    </>
  );
}
