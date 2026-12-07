'use client';

import React from 'react';
import { MessageSquare, Pause, Play, RotateCw, Trash2 } from 'lucide-react';
import type { WarmupPool } from './warmup-page-types';

export function WarmupPoolActions({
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
  return (
    <div
      style={{
        padding: '0.6rem 1rem',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        display: 'flex',
        gap: '0.5rem',
        background: 'rgba(0,0,0,0.15)',
      }}
    >
      <button
        className="btn btn-secondary"
        style={{
          flex: 1,
          padding: '0.4rem',
          fontSize: '0.78rem',
          justifyContent: 'center',
        }}
        onClick={() => onSelectPool(pool.id)}
      >
        <MessageSquare size={14} />
        Ver Conversas
      </button>

      {pool.status === 'RUNNING' && (
        <button
          className="btn btn-secondary"
          style={{ padding: '0.4rem 0.75rem', fontSize: '0.78rem' }}
          onClick={() => onQuickAction(pool.id, 'pause')}
          disabled={isLoading}
        >
          {isLoading ? '...' : <Pause size={14} />}
        </button>
      )}

      {pool.status === 'PAUSED' && (
        <button
          className="btn btn-primary"
          style={{ padding: '0.4rem 0.75rem', fontSize: '0.78rem' }}
          onClick={() => onQuickAction(pool.id, 'resume')}
          disabled={isLoading}
        >
          {isLoading ? '...' : <Play size={14} />}
        </button>
      )}

      {pool.status === 'COMPLETED' && (
        <button
          className="btn btn-primary"
          style={{
            padding: '0.4rem 0.75rem',
            fontSize: '0.78rem',
            background: 'linear-gradient(135deg, #3b82f6, #06b6d4)',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            border: 'none',
          }}
          onClick={() => onQuickAction(pool.id, 'resume')}
          disabled={isLoading}
          title="Continuar Aquecendo Grupo em Modo Contínuo"
        >
          {isLoading ? '...' : <RotateCw size={12} />}
          <span>Continuar</span>
        </button>
      )}

      {(pool.status === 'RUNNING' || pool.status === 'PAUSED') && (
        <button
          className="btn btn-secondary"
          style={{
            padding: '0.4rem 0.75rem',
            fontSize: '0.78rem',
            color: '#fca5a5',
          }}
          onClick={() => {
            if (confirm('Encerrar aquecimento deste grupo?')) {
              onQuickAction(pool.id, 'stop');
            }
          }}
          disabled={isLoading}
        >
          ✗
        </button>
      )}

      {(pool.status === 'STOPPED' || pool.status === 'COMPLETED') && (
        <button
          className="btn btn-secondary"
          style={{
            padding: '0.4rem 0.75rem',
            fontSize: '0.78rem',
            color: '#ef4444',
          }}
          onClick={() => onDeletePool(pool.id)}
          disabled={isLoading}
          title="Apagar permanentemente"
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  );
}
