'use client';

import React from 'react';
import { AlertTriangle, Clock, RotateCw } from 'lucide-react';
import {
  STATUS_CONFIG,
  TYPE_ICONS,
  type WarmupCampaign,
} from './warmup-page-types';
import { WarmupCampaignActions } from './WarmupCampaignActions';

export function WarmupCampaignRow({
  camp,
  isLast,
  isBaseContact,
  isLoading,
  onSelectCampaign,
  onEditCampaign,
  onQuickAction,
  onDeleteCampaign,
}: {
  camp: WarmupCampaign;
  isLast: boolean;
  isBaseContact: boolean;
  isLoading: boolean;
  onSelectCampaign: (id: string) => void;
  onEditCampaign: (id: string) => void;
  onQuickAction: (id: string, action: 'pause' | 'resume' | 'stop') => void;
  onDeleteCampaign: (id: string) => void;
}) {
  const statusCfg = STATUS_CONFIG[camp.status] || STATUS_CONFIG.STOPPED;
  const progressPct = Math.min(
    100,
    (camp.msgsSentToday / Math.max(1, camp.targetMsgsToday)) * 100
  );
  const isMatured = camp.currentDay >= camp.totalDays;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.7rem 1.1rem',
        borderBottom: isLast ? 'none' : '1px solid rgba(255,255,255,0.05)',
        background:
          camp.status === 'RUNNING' ? 'rgba(16,185,129,0.02)' : 'transparent',
        transition: 'background 0.15s',
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: '50%',
          background: statusCfg.dot,
          flexShrink: 0,
        }}
      />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            color: 'rgba(255,255,255,0.9)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {camp.name || camp.targetPhone}
          </span>

          {isBaseContact ? (
            <span
              style={{
                fontSize: '0.62rem',
                background: 'rgba(245, 158, 11, 0.15)',
                color: '#fbbf24',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                padding: '1px 6px',
                borderRadius: '4px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                flexShrink: 0,
              }}
              title="Primeiro contato do chip (Fundação). Cria o histórico e a confiança inicial."
            >
              ⭐ Contato Base
            </span>
          ) : (
            <span
              style={{
                fontSize: '0.62rem',
                background: 'rgba(59, 130, 246, 0.15)',
                color: '#60a5fa',
                border: '1px solid rgba(59, 130, 246, 0.25)',
                padding: '1px 6px',
                borderRadius: '4px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                flexShrink: 0,
              }}
              title="Contato de Expansão de Rede. Prepara o chip para falar com pessoas novas."
            >
              🔄 Expansão
            </span>
          )}

          {isMatured ? (
            <span
              style={{
                fontSize: '0.62rem',
                background: 'rgba(16, 185, 129, 0.12)',
                color: '#34d399',
                padding: '1px 6px',
                borderRadius: '4px',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                flexShrink: 0,
              }}
              title="Ciclo concluído. Mantendo atividade contínua de segurança."
            >
              <RotateCw size={9} /> Maturado
            </span>
          ) : (
            <span
              style={{
                fontSize: '0.62rem',
                background: 'rgba(255, 255, 255, 0.06)',
                color: 'rgba(255, 255, 255, 0.65)',
                padding: '1px 6px',
                borderRadius: '4px',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              Dia {Math.min(camp.currentDay, camp.totalDays)}/{camp.totalDays}
            </span>
          )}

          {camp.stats?.consecutiveFailures !== undefined &&
            camp.stats.consecutiveFailures >= 3 && (
              <span
                style={{
                  fontSize: '0.62rem',
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#f87171',
                  padding: '1px 6px',
                  borderRadius: '4px',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  flexShrink: 0,
                }}
                title="O aquecimento foi pausado automaticamente após 3 falhas consecutivas de envio."
              >
                <AlertTriangle size={10} />
                Falha
              </span>
            )}
        </div>
        {camp.stats?.lastMessage && (
          <div
            style={{
              fontSize: '0.7rem',
              color: 'rgba(255,255,255,0.4)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              marginTop: '2px',
            }}
          >
            {TYPE_ICONS[camp.stats.lastMessage.type] || ''}{' '}
            {camp.stats.lastMessage.text}
          </div>
        )}
      </div>

      <div style={{ width: 140, flexShrink: 0 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '3px',
          }}
        >
          <span
            style={{
              fontSize: '0.72rem',
              color:
                camp.msgsSentToday >= camp.targetMsgsToday
                  ? '#10b981'
                  : 'rgba(255,255,255,0.75)',
              fontWeight: 700,
            }}
          >
            {camp.msgsSentToday}/{camp.targetMsgsToday} msgs
          </span>
          <span style={{ fontSize: '0.64rem', color: 'rgba(255,255,255,0.4)' }}>
            {Math.round(progressPct)}%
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
              width: `${progressPct}%`,
              background:
                progressPct >= 100
                  ? '#10b981'
                  : 'linear-gradient(90deg, #10b981, #34d399)',
              borderRadius: 2,
              transition: 'width 0.3s',
            }}
          />
        </div>
      </div>

      <div
        style={{
          fontSize: '0.65rem',
          color: 'rgba(255,255,255,0.35)',
          flexShrink: 0,
          minWidth: 52,
          textAlign: 'center',
        }}
      >
        <Clock size={10} style={{ marginBottom: 1 }} />
        <br />
        {camp.startHour}h–{camp.endHour}h
      </div>

      <WarmupCampaignActions
        camp={camp}
        isLoading={isLoading}
        onSelectCampaign={onSelectCampaign}
        onEditCampaign={onEditCampaign}
        onQuickAction={onQuickAction}
        onDeleteCampaign={onDeleteCampaign}
      />
    </div>
  );
}
