'use client';

import React from 'react';
import { ChevronDown, ChevronRight, Smartphone } from 'lucide-react';
import type { WarmupCampaign, WhatsAppInst } from './warmup-page-types';
import {
  computeChipStageMetrics,
  type ChipGroupSummary,
} from './warmup-chip-grouping';
import { WarmupCampaignRow } from './WarmupCampaignRow';
import { WarmupChipHeaderMetrics } from './WarmupChipHeaderMetrics';

function ChipStageBadge({
  currentStage,
  distinctContacts,
}: {
  currentStage: 'FOUNDATION' | 'EXPANSION' | 'MATURED';
  distinctContacts: number;
}) {
  if (currentStage === 'FOUNDATION') {
    return (
      <span
        style={{
          fontSize: '0.68rem',
          background: 'rgba(245, 158, 11, 0.12)',
          color: '#fbbf24',
          border: '1px solid rgba(245, 158, 11, 0.25)',
          borderRadius: '5px',
          padding: '1px 7px',
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
        }}
        title="Fase 1: Aquecendo primeiro contato base para criar histórico e confiança."
      >
        🌱 Fase 1: Fundação
      </span>
    );
  }

  if (currentStage === 'EXPANSION') {
    return (
      <span
        style={{
          fontSize: '0.68rem',
          background: 'rgba(59, 130, 246, 0.15)',
          color: '#60a5fa',
          border: '1px solid rgba(59, 130, 246, 0.3)',
          borderRadius: '5px',
          padding: '1px 7px',
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
        }}
        title="Fase 2: Contato base concluído! Adicionando novas conversas para acostumar a Meta com novos contatos antes de disparos frios."
      >
        🚀 Fase 2: Expansão ({distinctContacts} contatos)
      </span>
    );
  }

  return (
    <span
      style={{
        fontSize: '0.68rem',
        background: 'rgba(16, 185, 129, 0.15)',
        color: '#34d399',
        border: '1px solid rgba(16, 185, 129, 0.3)',
        borderRadius: '5px',
        padding: '1px 7px',
        fontWeight: 700,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
      }}
      title="Fase 3: Chip maturado e rede expandida com sucesso! Liberado para disparos frios em massa."
    >
      🛡️ 100% Maturado (Pronto)
    </span>
  );
}

function ConnectedPartnersLine({ partnerChips }: { partnerChips: string[] }) {
  if (partnerChips.length === 0) return null;
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '5px',
        flexWrap: 'wrap',
        marginTop: '4px',
      }}
    >
      <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.45)' }}>
        Aquecendo com:
      </span>
      {partnerChips.map((chip) => (
        <span
          key={chip}
          style={{
            fontSize: '0.66rem',
            fontWeight: 700,
            color: '#34d399',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.25)',
            borderRadius: '999px',
            padding: '1px 7px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <span
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: '#10b981',
            }}
          />
          {chip}
        </span>
      ))}
    </div>
  );
}

function getStatusDotColor(status: string | undefined): string {
  if (status === 'CONNECTED') return '#10b981';
  if (status === 'INITIALIZING') return '#f59e0b';
  return '#ef4444';
}

export function WarmupChipGroupCard({
  instanceName,
  ownCampaigns,
  summary,
  inst,
  isCollapsed,
  actionLoading,
  onToggleCollapse,
  onEditCapacity,
  onNewCampaign,
  onSelectCampaign,
  onEditCampaign,
  onQuickAction,
  onDeleteCampaign,
}: {
  instanceName: string;
  ownCampaigns: WarmupCampaign[];
  summary: ChipGroupSummary;
  inst: WhatsAppInst | undefined;
  isCollapsed: boolean;
  actionLoading: string | null;
  onToggleCollapse: () => void;
  onEditCapacity: (baseLimit: number, dailyLimitToday: number) => void;
  onNewCampaign: () => void;
  onSelectCampaign: (id: string) => void;
  onEditCampaign: (id: string) => void;
  onQuickAction: (id: string, action: 'pause' | 'resume' | 'stop') => void;
  onDeleteCampaign: (id: string) => void;
}) {
  const { rows, connectedPartnerChips, runningCount, pausedCount } = summary;
  const chipHasActive = runningCount > 0;
  const metrics = computeChipStageMetrics(ownCampaigns, inst);

  return (
    <div
      className="card"
      style={{
        padding: 0,
        overflow: 'hidden',
        border: chipHasActive
          ? '1px solid rgba(16,185,129,0.25)'
          : '1px solid rgba(255,255,255,0.07)',
      }}
    >
      <div
        onClick={onToggleCollapse}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          padding: '0.9rem 1.1rem',
          cursor: 'pointer',
          background: chipHasActive
            ? 'rgba(16,185,129,0.06)'
            : 'rgba(255,255,255,0.02)',
          borderBottom: isCollapsed
            ? 'none'
            : '1px solid rgba(255,255,255,0.07)',
          transition: 'background 0.2s',
        }}
      >
        <div style={{ color: 'rgba(255,255,255,0.4)', flexShrink: 0 }}>
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
        </div>

        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: '50%',
            background: chipHasActive
              ? 'rgba(16,185,129,0.15)'
              : 'rgba(255,255,255,0.07)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Smartphone size={16} color={chipHasActive ? '#10b981' : '#6b7280'} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: '0.97rem',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <span>{instanceName}</span>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: getStatusDotColor(inst?.status),
                display: 'inline-block',
              }}
              title={inst?.status || 'OFFLINE'}
            />
            <ChipStageBadge
              currentStage={metrics.currentStage}
              distinctContacts={metrics.distinctContacts}
            />
          </div>

          <div
            style={{
              fontSize: '0.72rem',
              color: 'rgba(255,255,255,0.45)',
              marginTop: 2,
            }}
          >
            {rows.length} conversa{rows.length !== 1 ? 's' : ''}
            {runningCount > 0 && (
              <span style={{ color: '#10b981', marginLeft: 6 }}>
                ● {runningCount} ativa{runningCount !== 1 ? 's' : ''}
              </span>
            )}
            {pausedCount > 0 && (
              <span style={{ color: '#f59e0b', marginLeft: 6 }}>
                ⏸ {pausedCount} pausada{pausedCount !== 1 ? 's' : ''}
              </span>
            )}
            {summary.partnerCount > 0 && (
              <span style={{ color: 'rgba(255,255,255,0.35)', marginLeft: 6 }}>
                ({summary.ownCount} própria{summary.ownCount !== 1 ? 's' : ''} •{' '}
                {summary.partnerCount} de parceiros)
              </span>
            )}
          </div>

          <ConnectedPartnersLine partnerChips={connectedPartnerChips} />
        </div>

        <WarmupChipHeaderMetrics
          realChipHeat={metrics.realChipHeat}
          chipTotalMsgsToday={metrics.chipTotalMsgsToday}
          dailyLimitToday={metrics.dailyLimitToday}
          baseLimit={metrics.baseLimit}
          coldRemaining={metrics.coldRemaining}
          onEditCapacity={() =>
            onEditCapacity(metrics.baseLimit, metrics.dailyLimitToday)
          }
          onNewCampaign={onNewCampaign}
        />
      </div>

      {!isCollapsed && (
        <div>
          {rows.length === 0 && (
            <div
              style={{
                padding: '2rem 1.5rem',
                textAlign: 'center',
                color: 'rgba(255,255,255,0.4)',
                fontSize: '0.85rem',
              }}
            >
              Nenhum aquecimento configurado para este chip. Clique em &quot;+
              Conversa&quot; para iniciar a Fundação.
            </div>
          )}
          {rows.map((row, idx) => (
            <WarmupCampaignRow
              key={`${row.role}:${row.campaign.id}`}
              camp={row.campaign}
              role={row.role}
              partnerChipNames={row.partnerChipNames}
              isLast={idx === rows.length - 1}
              isBaseContact={row.isBaseContact}
              isLoading={actionLoading === row.campaign.id}
              onSelectCampaign={onSelectCampaign}
              onEditCampaign={onEditCampaign}
              onQuickAction={onQuickAction}
              onDeleteCampaign={onDeleteCampaign}
            />
          ))}
        </div>
      )}
    </div>
  );
}
