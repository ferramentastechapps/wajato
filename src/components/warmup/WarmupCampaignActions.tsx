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

const compactBtnStyle: React.CSSProperties = {
  minHeight: '32px',
  padding: '0.32rem 0.6rem',
  fontSize: '0.75rem',
};

export function WarmupCampaignActions({
  camp,
  isLoading,
  chipOnline = true,
  offlineTooltip,
  onSelectCampaign,
  onEditCampaign,
  onQuickAction,
  onDeleteCampaign,
}: {
  camp: WarmupCampaign;
  isLoading: boolean;
  chipOnline?: boolean;
  offlineTooltip?: string;
  onSelectCampaign: (id: string) => void;
  onEditCampaign: (id: string) => void;
  onQuickAction: (id: string, action: 'pause' | 'resume' | 'stop') => void;
  onDeleteCampaign: (id: string) => void;
}) {
  const resumeBlockedTooltip =
    offlineTooltip || 'Chip offline — conecte em Conexões para retomar';
  return (
    <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
      <button
        type="button"
        className="btn btn-secondary"
        style={compactBtnStyle}
        onClick={() => onSelectCampaign(camp.id)}
        title="Ver conversa"
      >
        <MessageSquare size={13} />
      </button>

      <button
        type="button"
        className="btn btn-secondary"
        style={compactBtnStyle}
        onClick={() => onEditCampaign(camp.id)}
        title="Editar ciclo"
      >
        <Edit size={13} />
      </button>

      {camp.status === 'RUNNING' && (
        <button
          type="button"
          className="btn btn-secondary"
          style={compactBtnStyle}
          onClick={() => onQuickAction(camp.id, 'pause')}
          disabled={isLoading}
          title="Pausar"
        >
          {isLoading ? '…' : <Pause size={13} />}
        </button>
      )}

      {camp.status === 'PAUSED' && (
        <button
          type="button"
          className="btn btn-primary"
          style={
            chipOnline
              ? compactBtnStyle
              : { ...compactBtnStyle, opacity: 0.45, cursor: 'not-allowed' }
          }
          onClick={() => onQuickAction(camp.id, 'resume')}
          disabled={isLoading || !chipOnline}
          title={chipOnline ? 'Retomar' : resumeBlockedTooltip}
          aria-label={chipOnline ? 'Retomar' : resumeBlockedTooltip}
        >
          {isLoading ? '…' : <Play size={13} />}
        </button>
      )}

      {camp.status === 'COMPLETED' && (
        <button
          type="button"
          className="btn btn-primary"
          style={
            chipOnline
              ? compactBtnStyle
              : { ...compactBtnStyle, opacity: 0.45, cursor: 'not-allowed' }
          }
          onClick={() => onQuickAction(camp.id, 'resume')}
          disabled={isLoading || !chipOnline}
          title={
            chipOnline
              ? 'Continuar Aquecendo em Modo Manutenção Perpétua'
              : resumeBlockedTooltip
          }
          aria-label={
            chipOnline
              ? 'Continuar Aquecendo em Modo Manutenção Perpétua'
              : resumeBlockedTooltip
          }
        >
          {isLoading ? '…' : <RotateCw size={11} />}
          <span>Continuar</span>
        </button>
      )}

      {(camp.status === 'RUNNING' || camp.status === 'PAUSED') && (
        <button
          type="button"
          className="btn btn-secondary"
          style={{ ...compactBtnStyle, color: 'var(--error)' }}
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
          type="button"
          className="btn btn-secondary"
          style={{ ...compactBtnStyle, color: 'var(--error)' }}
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
