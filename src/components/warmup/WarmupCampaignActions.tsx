'use client';

import React from 'react';
import {
  Edit,
  MessageSquare,
  Pause,
  Play,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type { WarmupCampaign } from './warmup-page-types';

export function WarmupCampaignActions({
  camp,
  isLoading,
  onSelectCampaign,
  onEditCampaign,
  onQuickAction,
  onDeleteCampaign,
}: {
  camp: WarmupCampaign;
  isLoading: boolean;
  onSelectCampaign: (id: string) => void;
  onEditCampaign: (id: string) => void;
  onQuickAction: (id: string, action: 'pause' | 'resume' | 'stop') => void;
  onDeleteCampaign: (id: string) => void;
}) {
  return (
    <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
      <button
        className="btn btn-secondary"
        style={{ padding: '0.3rem 0.55rem', fontSize: '0.72rem' }}
        onClick={() => onSelectCampaign(camp.id)}
        title="Ver conversa"
      >
        <MessageSquare size={13} />
      </button>

      <button
        className="btn btn-secondary"
        style={{ padding: '0.3rem 0.55rem', fontSize: '0.72rem' }}
        onClick={() => onEditCampaign(camp.id)}
        title="Editar ciclo"
      >
        <Edit size={13} />
      </button>

      {camp.status === 'RUNNING' && (
        <button
          className="btn btn-secondary"
          style={{ padding: '0.3rem 0.55rem', fontSize: '0.72rem' }}
          onClick={() => onQuickAction(camp.id, 'pause')}
          disabled={isLoading}
          title="Pausar"
        >
          {isLoading ? '…' : <Pause size={13} />}
        </button>
      )}

      {camp.status === 'PAUSED' && (
        <button
          className="btn btn-primary"
          style={{ padding: '0.3rem 0.55rem', fontSize: '0.72rem' }}
          onClick={() => onQuickAction(camp.id, 'resume')}
          disabled={isLoading}
          title="Retomar"
        >
          {isLoading ? '…' : <Play size={13} />}
        </button>
      )}

      {camp.status === 'COMPLETED' && (
        <button
          className="btn btn-primary"
          style={{
            padding: '0.3rem 0.6rem',
            fontSize: '0.72rem',
            background: 'linear-gradient(135deg, #3b82f6, #06b6d4)',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            border: 'none',
          }}
          onClick={() => onQuickAction(camp.id, 'resume')}
          disabled={isLoading}
          title="Continuar Aquecendo em Modo Manutenção Perpétua"
        >
          {isLoading ? '…' : <RotateCw size={11} />}
          <span>Continuar</span>
        </button>
      )}

      {(camp.status === 'RUNNING' || camp.status === 'PAUSED') && (
        <button
          className="btn btn-secondary"
          style={{
            padding: '0.3rem 0.55rem',
            fontSize: '0.72rem',
            color: '#fca5a5',
          }}
          onClick={() => {
            if (confirm('Encerrar este aquecimento?')) {
              onQuickAction(camp.id, 'stop');
            }
          }}
          disabled={isLoading}
          title="Encerrar"
        >
          ✗
        </button>
      )}

      {(camp.status === 'STOPPED' || camp.status === 'COMPLETED') && (
        <button
          className="btn btn-secondary"
          style={{
            padding: '0.3rem 0.55rem',
            fontSize: '0.72rem',
            color: '#ef4444',
          }}
          onClick={() => onDeleteCampaign(camp.id)}
          disabled={isLoading}
          title="Apagar permanentemente"
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}
