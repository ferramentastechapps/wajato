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
        className="badge badge-warning"
        style={{ fontSize: '0.68rem', padding: '0.18rem 0.55rem' }}
        title="Fase 1: Aquecendo primeiro contato base para criar histórico e confiança."
      >
        🌱 Fase 1: Fundação
      </span>
    );
  }

  if (currentStage === 'EXPANSION') {
    return (
      <span
        className="badge badge-info"
        style={{ fontSize: '0.68rem', padding: '0.18rem 0.55rem' }}
        title="Fase 2: Contato base concluído! Adicionando novas conversas para acostumar a Meta com novos contatos antes de disparos frios."
      >
        🚀 Fase 2: Expansão ({distinctContacts} contatos)
      </span>
    );
  }

  return (
    <span
      className="badge badge-success"
      style={{ fontSize: '0.68rem', padding: '0.18rem 0.55rem' }}
      title="Fase 3: Chip maturado e rede expandida com sucesso! Liberado para disparos frios em massa."
    >
      🛡️ 100% Maturado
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
        marginTop: '6px',
      }}
    >
      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
        Aquecendo com:
      </span>
      {partnerChips.map((chip) => (
        <span
          key={chip}
          className="badge badge-success"
          style={{ fontSize: '0.66rem', padding: '0.12rem 0.5rem' }}
        >
          {chip}
        </span>
      ))}
    </div>
  );
}

function getStatusBadgeClass(status: string | undefined): string {
  if (status === 'CONNECTED') return 'badge badge-success';
  if (status === 'INITIALIZING') return 'badge badge-warning';
  return 'badge badge-error';
}

function getStatusLabel(status: string | undefined): string {
  if (status === 'CONNECTED') return 'Online';
  if (status === 'INITIALIZING') return 'Conectando';
  return 'Offline';
}

export function WarmupChipGroupCard({
  instanceName,
  ownCampaigns,
  summary,
  inst,
  instances,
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
  instances: WhatsAppInst[];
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
      className="card-glass"
      style={{
        padding: 0,
        overflow: 'hidden',
        borderLeft: `4px solid ${chipHasActive ? 'var(--success)' : 'var(--border)'}`,
      }}
    >
      <div
        onClick={onToggleCollapse}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.85rem',
          padding: '1rem 1.25rem',
          cursor: 'pointer',
          flexWrap: 'wrap',
          borderBottom: isCollapsed ? 'none' : '1px solid var(--border)',
          transition: 'background 0.2s',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            flex: 1,
            minWidth: '240px',
          }}
        >
          <div style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
            {isCollapsed ? (
              <ChevronRight size={17} />
            ) : (
              <ChevronDown size={17} />
            )}
          </div>

          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: '12px',
              background: chipHasActive
                ? 'rgba(16, 185, 129, 0.14)'
                : 'var(--bg-tertiary)',
              color: chipHasActive ? 'var(--success)' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Smartphone size={18} />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontWeight: 700,
                fontSize: '1rem',
                color: 'var(--text-primary)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                flexWrap: 'wrap',
              }}
            >
              <span>{instanceName}</span>
              <span
                className={getStatusBadgeClass(inst?.status)}
                style={{ fontSize: '0.66rem', padding: '0.14rem 0.5rem' }}
              >
                {getStatusLabel(inst?.status)}
              </span>
              <ChipStageBadge
                currentStage={metrics.currentStage}
                distinctContacts={metrics.distinctContacts}
              />
            </div>

            <div
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
                marginTop: '3px',
              }}
            >
              {rows.length} conversa{rows.length !== 1 ? 's' : ''}
              {runningCount > 0 && (
                <span style={{ color: 'var(--success)', marginLeft: 8 }}>
                  ● {runningCount} ativa{runningCount !== 1 ? 's' : ''}
                </span>
              )}
              {pausedCount > 0 && (
                <span style={{ color: 'var(--warning)', marginLeft: 8 }}>
                  ⏸ {pausedCount} pausada{pausedCount !== 1 ? 's' : ''}
                </span>
              )}
              {summary.partnerCount > 0 && (
                <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>
                  ({summary.ownCount} própria{summary.ownCount !== 1 ? 's' : ''}{' '}
                  • {summary.partnerCount} de parceiros)
                </span>
              )}
            </div>

            <ConnectedPartnersLine partnerChips={connectedPartnerChips} />
          </div>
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
                color: 'var(--text-muted)',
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
              instances={instances}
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
