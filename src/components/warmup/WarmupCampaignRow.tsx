'use client';

import React from 'react';
import { AlertTriangle, Clock, RotateCw, Smartphone } from 'lucide-react';
import {
  STATUS_CONFIG,
  TYPE_ICONS,
  type WarmupCampaign,
  type WhatsAppInst,
} from './warmup-page-types';
import { getCampaignChipConnectivity } from './warmup-chip-status';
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
        className="badge badge-info"
        style={{ fontSize: '0.64rem', padding: '0.12rem 0.5rem' }}
        title={`Conversa iniciada pelo chip ${sourceInstance} com este chip`}
      >
        Iniciada por {sourceInstance}
      </span>
    );
  }

  if (isBaseContact) {
    return (
      <span
        className="badge badge-warning"
        style={{ fontSize: '0.64rem', padding: '0.12rem 0.5rem' }}
        title="Primeiro contato do chip (Fundação). Cria o histórico e a confiança inicial."
      >
        Contato Base
      </span>
    );
  }

  return (
    <span
      className="badge badge-info"
      style={{ fontSize: '0.64rem', padding: '0.12rem 0.5rem' }}
      title="Contato de Expansão de Rede. Prepara o chip para falar com pessoas novas."
    >
      Expansão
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
    <div style={{ width: 155, flexShrink: 0 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.72rem',
        }}
      >
        <span
          style={{
            color: reachedGoal ? 'var(--success)' : 'var(--text-primary)',
            fontWeight: 700,
          }}
        >
          {msgsSentToday}/{targetMsgsToday} msgs hoje
        </span>
        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
          {Math.round(progressPct)}%
        </span>
      </div>
      <div
        className="progress-container"
        style={{ height: '5px', marginTop: '4px' }}
      >
        <div
          className="progress-bar"
          style={{
            width: `${progressPct}%`,
            background: reachedGoal
              ? 'var(--success)'
              : 'linear-gradient(90deg, var(--secondary), var(--primary))',
          }}
        />
      </div>
    </div>
  );
}

function getRowStatusClass(status: WarmupCampaign['status']): string {
  if (status === 'RUNNING') return 'badge badge-success';
  if (status === 'PAUSED') return 'badge badge-warning';
  if (status === 'COMPLETED') return 'badge badge-info';
  return 'badge badge-error';
}

export function WarmupCampaignRow({
  camp,
  role = 'OWNER',
  partnerChipNames = [],
  isLast,
  isBaseContact,
  isLoading,
  instances,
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
  instances: WhatsAppInst[];
  onSelectCampaign: (id: string) => void;
  onEditCampaign: (id: string) => void;
  onQuickAction: (id: string, action: 'pause' | 'resume' | 'stop') => void;
  onDeleteCampaign: (id: string) => void;
}) {
  const statusCfg = STATUS_CONFIG[camp.status] || STATUS_CONFIG.STOPPED;
  const isMatured = camp.currentDay >= camp.totalDays;
  const hasConsecutiveFailures = (camp.stats?.consecutiveFailures ?? 0) >= 3;
  const lastMessage = camp.stats?.lastMessage;
  const connectivity = getCampaignChipConnectivity(camp, instances);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.85rem',
        padding: '0.85rem 1.25rem',
        borderBottom: isLast ? 'none' : '1px solid var(--border)',
        flexWrap: 'wrap',
        transition: 'background 0.15s',
      }}
    >
      <div style={{ flex: 1, minWidth: '220px' }}>
        <div
          style={{
            fontSize: '0.88rem',
            fontWeight: 600,
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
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
                fontSize: '0.68rem',
                background: 'var(--bg-tertiary)',
                color: 'var(--success)',
                border: '1px solid var(--border)',
                padding: '0.14rem 0.5rem',
                borderRadius: 'var(--radius-full)',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                flexShrink: 0,
              }}
              title={`Chip conectado em conversa: ${partner}`}
            >
              <Smartphone size={11} />↔ {partner}
            </span>
          ))}

          <RoleAndStageBadge
            role={role}
            sourceInstance={camp.sourceInstance}
            isBaseContact={isBaseContact}
          />

          <span
            className={getRowStatusClass(camp.status)}
            style={{ fontSize: '0.64rem', padding: '0.12rem 0.5rem' }}
          >
            {statusCfg.label}
          </span>

          {!connectivity.canResume && (
            <span
              className="badge badge-error"
              style={{ fontSize: '0.64rem', padding: '0.12rem 0.5rem' }}
              title={connectivity.tooltip}
            >
              {connectivity.badgeLabel}
            </span>
          )}

          <span
            style={{
              fontSize: '0.66rem',
              background: 'var(--bg-tertiary)',
              color: isMatured ? 'var(--success)' : 'var(--text-secondary)',
              padding: '0.14rem 0.5rem',
              borderRadius: 'var(--radius-full)',
              border: '1px solid var(--border)',
              fontWeight: 600,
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
                <RotateCw size={10} /> Maturado
              </>
            ) : (
              `Dia ${Math.min(camp.currentDay, camp.totalDays)}/${camp.totalDays}`
            )}
          </span>

          {hasConsecutiveFailures && (
            <span
              className="badge badge-error"
              style={{ fontSize: '0.64rem', padding: '0.12rem 0.5rem' }}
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
              fontSize: '0.74rem',
              color: 'var(--text-muted)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              marginTop: '4px',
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
          fontSize: '0.68rem',
          color: 'var(--text-muted)',
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border)',
          borderRadius: '10px',
          padding: '0.3rem 0.55rem',
          flexShrink: 0,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
        }}
        title={`Janela de envio permitida: ${camp.startHour}h às ${camp.endHour}h`}
      >
        <Clock size={11} />
        <span>
          {camp.startHour}h–{camp.endHour}h
        </span>
      </div>

      <WarmupCampaignActions
        camp={camp}
        isLoading={isLoading}
        chipOnline={connectivity.canResume}
        offlineTooltip={connectivity.tooltip}
        onSelectCampaign={onSelectCampaign}
        onEditCampaign={onEditCampaign}
        onQuickAction={onQuickAction}
        onDeleteCampaign={onDeleteCampaign}
      />
    </div>
  );
}
