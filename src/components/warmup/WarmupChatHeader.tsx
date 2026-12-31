import React from 'react';
import { X, RefreshCw, Pause, Play, Trash2, Edit } from 'lucide-react';
import {
  WarmupAvatar,
  WarmupChatCampaign,
  WarmupContactInfo,
} from '@/components/warmup/WarmupChatPrimitives';

interface WarmupChatHeaderProps {
  campaign: WarmupChatCampaign | null;
  contactInfo: WarmupContactInfo | null;
  displayName: string;
  subTitle: string;
  loading: boolean;
  actionLoading: boolean;
  chipOnline?: boolean;
  offlineLabel?: string;
  offlineTooltip?: string;
  unrepliedCount: number;
  totalLogsCount: number;
  onAction: (action: 'pause' | 'resume' | 'stop') => void;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

const iconBtn = (style: React.CSSProperties = {}): React.CSSProperties => ({
  padding: '0.35rem',
  background: 'rgba(255,255,255,0.15)',
  border: 'none',
  borderRadius: '6px',
  cursor: 'pointer',
  color: 'white',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  ...style,
});

export function WarmupChatHeader({
  campaign,
  contactInfo,
  displayName,
  subTitle,
  loading,
  actionLoading,
  chipOnline = true,
  offlineLabel,
  offlineTooltip,
  unrepliedCount,
  totalLogsCount,
  onAction,
  onEdit,
  onDelete,
  onClose,
}: WarmupChatHeaderProps) {
  const statusColor =
    campaign?.status === 'RUNNING'
      ? '#10b981'
      : campaign?.status === 'PAUSED'
        ? '#f59e0b'
        : campaign?.status === 'COMPLETED'
          ? '#3b82f6'
          : '#6b7280';

  return (
    <>
      <div
        style={{
          background: 'linear-gradient(135deg, #075e54, #128c7e)',
          padding: '0.75rem 1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          flexShrink: 0,
        }}
      >
        <WarmupAvatar
          src={contactInfo?.profilePicUrl}
          name={displayName}
          size={42}
        />

        <div style={{ flex: 1, minWidth: 0 }}>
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
            {contactInfo?.isGroup ? '👥 ' : ''}
            {displayName}
          </div>
          <div
            style={{
              fontSize: '0.7rem',
              color: 'rgba(255,255,255,0.7)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                background: statusColor,
                borderRadius: '50%',
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            {campaign?.status === 'RUNNING'
              ? 'Ativo'
              : campaign?.status === 'PAUSED'
                ? 'Pausado'
                : campaign?.status}
            {campaign && ` • Dia ${campaign.currentDay}/${campaign.totalDays}`}
            {subTitle && subTitle !== displayName && (
              <span
                style={{
                  color: 'rgba(255,255,255,0.5)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                • {subTitle}
              </span>
            )}
            {!chipOnline && offlineLabel && (
              <span
                style={{
                  background: 'rgba(239,68,68,0.28)',
                  color: '#fecaca',
                  padding: '0.08rem 0.4rem',
                  borderRadius: '999px',
                  fontSize: '0.64rem',
                  fontWeight: 700,
                }}
                title={offlineTooltip}
              >
                {offlineLabel}
              </span>
            )}
            {loading && (
              <RefreshCw
                size={10}
                style={{ animation: 'spin 1s linear infinite' }}
              />
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          {campaign?.status === 'RUNNING' && (
            <button
              onClick={() => onAction('pause')}
              disabled={actionLoading}
              title="Pausar"
              style={iconBtn()}
            >
              <Pause size={16} />
            </button>
          )}
          {campaign?.status === 'PAUSED' && (
            <button
              onClick={() => onAction('resume')}
              disabled={actionLoading || !chipOnline}
              title={
                chipOnline
                  ? 'Retomar'
                  : offlineTooltip ||
                    'Chip offline — conecte em Conexões para retomar'
              }
              style={iconBtn({
                background: 'rgba(16,185,129,0.3)',
                opacity: chipOnline ? 1 : 0.45,
                cursor: chipOnline ? 'pointer' : 'not-allowed',
              })}
            >
              <Play size={16} />
            </button>
          )}
          {(campaign?.status === 'RUNNING' ||
            campaign?.status === 'PAUSED') && (
            <button
              onClick={() => onAction('stop')}
              disabled={actionLoading}
              title="Encerrar"
              style={iconBtn({ background: 'rgba(239,68,68,0.3)' })}
            >
              <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>✗</span>
            </button>
          )}
          <button
            onClick={onEdit}
            disabled={actionLoading}
            title="Editar Ciclo"
            style={iconBtn({
              background: 'rgba(245,158,11,0.2)',
              color: '#fca5a5',
            })}
          >
            <Edit size={14} style={{ color: '#f59e0b' }} />
          </button>
          <button
            onClick={onDelete}
            disabled={actionLoading}
            title="Remover campanha"
            style={iconBtn({
              background: 'rgba(239,68,68,0.2)',
              color: '#fca5a5',
            })}
          >
            <Trash2 size={14} />
          </button>
          <button onClick={onClose} style={iconBtn()}>
            <X size={18} />
          </button>
        </div>
      </div>

      {campaign && (
        <div
          style={{
            background: 'rgba(7,94,84,0.3)',
            padding: '0.5rem 1rem',
            display: 'flex',
            gap: '1.25rem',
            fontSize: '0.72rem',
            color: 'rgba(255,255,255,0.7)',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            flexShrink: 0,
            flexWrap: 'wrap',
          }}
        >
          <span>
            📊 Hoje:{' '}
            <strong style={{ color: 'white' }}>
              {campaign.msgsSentToday}/{campaign.targetMsgsToday}
            </strong>
          </span>
          <span>
            🔥 Heat:{' '}
            <strong style={{ color: '#f59e0b' }}>
              {campaign.heatScore}/100
            </strong>
          </span>
          <span>
            📅 Dia:{' '}
            <strong style={{ color: 'white' }}>
              {campaign.currentDay}/{campaign.totalDays}
            </strong>
          </span>
          <span>
            ↩️ Sem resposta:{' '}
            <strong
              style={{ color: unrepliedCount > 0 ? '#f59e0b' : '#10b981' }}
            >
              {unrepliedCount}
            </strong>
          </span>
          <span>
            💬 Total:{' '}
            <strong style={{ color: 'white' }}>{totalLogsCount}</strong>
          </span>
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              minWidth: 80,
            }}
          >
            <div
              style={{
                flex: 1,
                height: 4,
                background: 'rgba(255,255,255,0.1)',
                borderRadius: 2,
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${Math.min(100, (campaign.msgsSentToday / Math.max(1, campaign.targetMsgsToday)) * 100)}%`,
                  background: 'linear-gradient(90deg, #10b981, #34d399)',
                  borderRadius: 2,
                  transition: 'width 0.5s',
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
