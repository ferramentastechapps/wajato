'use client';

import React from 'react';
import { AlertTriangle, Clock, RotateCw, Smartphone } from 'lucide-react';
import {
  STATUS_CONFIG,
  TYPE_ICONS,
  type WarmupCampaign,
} from './warmup-page-types';
import { WarmupCampaignActions } from './WarmupCampaignActions';

function RoleAndStageBadge({
  role,
  sourceInstance,
  isBaseContact,
}: {
  role: 'OWNER' | 'PARTNER';
  sourceInstance: string;
  isBaseContact: boolean;
}) {
  if (role === 'PARTNER') {
    return (
      <span
        style={{
          fontSize: '0.62rem',
          background: 'rgba(56, 189, 248, 0.14)',
          color: '#38bdf8',
          border: '1px solid rgba(56, 189, 248, 0.3)',
          padding: '1px 6px',
          borderRadius: '4px',
          fontWeight: 700,
          flexShrink: 0,
        }}
        title={`Conversa iniciada pelo chip ${sourceInstance} com este chip`}
      >
        🔗 Iniciada por {sourceInstance}
      </span>
    );
  }

  if (isBaseContact) {
    return (
      <span
        style={{
          fontSize: '0.62rem',
          background: 'rgba(245, 158, 11, 0.15)',
          color: '#fbbf24',
          border: '1px solid rgba(245, 158, 11, 0.25)',
          padding: '1px 6px',
          borderRadius: '4px',
          fontWeight: 700,
          flexShrink: 0,
        }}
        title="Primeiro contato do chip (Fundação). Cria o histórico e a confiança inicial."
      >
        ⭐ Contato Base
      </span>
    );
  }

  return (
    <span
      style={{
        fontSize: '0.62rem',
        background: 'rgba(59, 130, 246, 0.15)',
        color: '#60a5fa',
        border: '1px solid rgba(59, 130, 246, 0.25)',
        padding: '1px 6px',
        borderRadius: '4px',
        fontWeight: 700,
        flexShrink: 0,
      }}
      title="Contato de Expansão de Rede. Prepara o chip para falar com pessoas novas."
    >
      🔄 Expansão
    </span>
  );
}

function CampaignProgressCell({
  msgsSentToday,
  targetMsgsToday,
}: {
  msgsSentToday: number;
  targetMsgsToday: number;
}) {
  const progressPct = Math.min(
    100,
    (msgsSentToday / Math.max(1, targetMsgsToday)) * 100
  );
  const reachedGoal = msgsSentToday >= targetMsgsToday;

  return (
    <div style={{ width: 150, flexShrink: 0 }}>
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
            color: reachedGoal ? '#10b981' : 'rgba(255,255,255,0.75)',
            fontWeight: 700,
          }}
        >
          {msgsSentToday}/{targetMsgsToday} msgs hoje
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
  );
}

export function WarmupCampaignRow({
  camp,
  role = 'OWNER',
  partnerChipNames = [],
  isLast,
  isBaseContact,
  isLoading,
  onSelectCampaign,
  onEditCampaign,
  onQuickAction,
  onDeleteCampaign,
}: {
  camp: WarmupCampaign;
  role?: 'OWNER' | 'PARTNER';
  partnerChipNames?: string[];
  isLast: boolean;
  isBaseContact: boolean;
  isLoading: boolean;
  onSelectCampaign: (id: string) => void;
  onEditCampaign: (id: string) => void;
  onQuickAction: (id: string, action: 'pause' | 'resume' | 'stop') => void;
  onDeleteCampaign: (id: string) => void;
}) {
  const statusCfg = STATUS_CONFIG[camp.status] || STATUS_CONFIG.STOPPED;
  const isMatured = camp.currentDay >= camp.totalDays;
  const hasConsecutiveFailures = (camp.stats?.consecutiveFailures ?? 0) >= 3;
  const lastMessage = camp.stats?.lastMessage;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.75rem 1.1rem',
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
        title={statusCfg.label}
      />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            color: 'rgba(255,255,255,0.92)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              maxWidth: '260px',
            }}
          >
            {camp.name || camp.targetPhone}
          </span>

          {partnerChipNames.map((partner) => (
            <span
              key={partner}
              style={{
                fontSize: '0.64rem',
                background: 'rgba(16, 185, 129, 0.14)',
                color: '#34d399',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                padding: '1px 6px',
                borderRadius: '4px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                flexShrink: 0,
              }}
              title={`Chip conectado em conversa: ${partner}`}
            >
              <Smartphone size={10} />↔ {partner}
            </span>
          ))}

          <RoleAndStageBadge
            role={role}
            sourceInstance={camp.sourceInstance}
            isBaseContact={isBaseContact}
          />

          <span
            style={{
              fontSize: '0.62rem',
              background: statusCfg.bg,
              color: statusCfg.color,
              padding: '1px 6px',
              borderRadius: '4px',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {statusCfg.label}
          </span>

          <span
            style={{
              fontSize: '0.62rem',
              background: isMatured
                ? 'rgba(16, 185, 129, 0.12)'
                : 'rgba(255, 255, 255, 0.06)',
              color: isMatured ? '#34d399' : 'rgba(255, 255, 255, 0.65)',
              padding: '1px 6px',
              borderRadius: '4px',
              border: isMatured
                ? '1px solid rgba(16, 185, 129, 0.25)'
                : '1px solid rgba(255, 255, 255, 0.12)',
              fontWeight: isMatured ? 700 : 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              flexShrink: 0,
            }}
            title={
              isMatured
                ? 'Ciclo concluído. Mantendo atividade contínua de segurança.'
                : undefined
            }
          >
            {isMatured ? (
              <>
                <RotateCw size={9} /> Maturado
              </>
            ) : (
              `Dia ${Math.min(camp.currentDay, camp.totalDays)}/${camp.totalDays}`
            )}
          </span>

          {hasConsecutiveFailures && (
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

        {lastMessage && (
          <div
            style={{
              fontSize: '0.7rem',
              color: 'rgba(255,255,255,0.45)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              marginTop: '3px',
            }}
          >
            {TYPE_ICONS[lastMessage.type] || ''} {lastMessage.text}
          </div>
        )}
      </div>

      <CampaignProgressCell
        msgsSentToday={camp.msgsSentToday}
        targetMsgsToday={camp.targetMsgsToday}
      />

      <div
        style={{
          fontSize: '0.65rem',
          color: 'rgba(255,255,255,0.4)',
          flexShrink: 0,
          minWidth: 52,
          textAlign: 'center',
        }}
        title={`Janela de envio permitida: ${camp.startHour}h às ${camp.endHour}h`}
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
