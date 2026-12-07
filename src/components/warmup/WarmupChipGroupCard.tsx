'use client';

import React from 'react';
import { ChevronDown, ChevronRight, Smartphone } from 'lucide-react';
import type { WarmupCampaign, WhatsAppInst } from './warmup-page-types';
import { WarmupCampaignRow } from './WarmupCampaignRow';
import { WarmupChipHeaderMetrics } from './WarmupChipHeaderMetrics';

export function WarmupChipGroupCard({
  instanceName,
  chipCampaigns,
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
  chipCampaigns: WarmupCampaign[];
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
  const runningCount = chipCampaigns.filter(
    (c) => c.status === 'RUNNING'
  ).length;
  const pausedCount = chipCampaigns.filter((c) => c.status === 'PAUSED').length;
  const chipCampaignsSentToday = chipCampaigns.reduce(
    (acc, c) => acc + (c.msgsSentToday || 0),
    0
  );
  const chipAvgHeat =
    chipCampaigns.length > 0
      ? Math.round(
          chipCampaigns.reduce((acc, c) => acc + c.heatScore, 0) /
            chipCampaigns.length
        )
      : 0;
  const chipHasActive = runningCount > 0;

  const baseLimit = inst?.maxDailyLimit || 200;
  const dailyLimitToday = inst?.dailyLimitToday || baseLimit;
  const chipTotalMsgsToday = Math.max(
    inst?.dailyMsgCount || 0,
    chipCampaignsSentToday
  );
  const coldRemaining = Math.max(0, dailyLimitToday - chipTotalMsgsToday);

  const hasCompletedFoundation = chipCampaigns.some(
    (c) => c.currentDay >= c.totalDays
  );
  const distinctContacts = new Set(chipCampaigns.map((c) => c.targetPhone))
    .size;

  let currentStage: 'FOUNDATION' | 'EXPANSION' | 'MATURED' = 'FOUNDATION';
  if (
    inst?.warmupStage === 'MATURED' ||
    (hasCompletedFoundation && distinctContacts >= 2)
  ) {
    currentStage = 'MATURED';
  } else if (inst?.warmupStage === 'EXPANSION' || hasCompletedFoundation) {
    currentStage = 'EXPANSION';
  }

  let realChipHeat = chipAvgHeat;
  if (currentStage === 'FOUNDATION') {
    realChipHeat = Math.min(75, chipAvgHeat);
  } else if (currentStage === 'EXPANSION') {
    realChipHeat = Math.min(95, Math.max(75, 75 + (distinctContacts - 1) * 8));
  } else {
    realChipHeat = 100;
  }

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
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            {instanceName}
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background:
                  inst?.status === 'CONNECTED'
                    ? '#10b981'
                    : inst?.status === 'INITIALIZING'
                      ? '#f59e0b'
                      : '#ef4444',
                display: 'inline-block',
              }}
              title={inst?.status || 'OFFLINE'}
            />

            {currentStage === 'FOUNDATION' && (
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
            )}

            {currentStage === 'EXPANSION' && (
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
            )}

            {currentStage === 'MATURED' && (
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
            )}
          </div>

          <div
            style={{
              fontSize: '0.72rem',
              color: 'rgba(255,255,255,0.4)',
              marginTop: 2,
            }}
          >
            {chipCampaigns.length} conversa
            {chipCampaigns.length !== 1 ? 's' : ''}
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
          </div>
        </div>

        <WarmupChipHeaderMetrics
          realChipHeat={realChipHeat}
          chipTotalMsgsToday={chipTotalMsgsToday}
          dailyLimitToday={dailyLimitToday}
          baseLimit={baseLimit}
          coldRemaining={coldRemaining}
          onEditCapacity={() => onEditCapacity(baseLimit, dailyLimitToday)}
          onNewCampaign={onNewCampaign}
        />
      </div>

      {!isCollapsed && (
        <div>
          {chipCampaigns.length === 0 && (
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
          {chipCampaigns.map((camp, idx) => (
            <WarmupCampaignRow
              key={camp.id}
              camp={camp}
              isLast={idx === chipCampaigns.length - 1}
              isBaseContact={idx === 0}
              isLoading={actionLoading === camp.id}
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
