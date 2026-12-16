'use client';

import React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Download,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type {
  SubscriptionSort,
  SubscriptionTab,
} from '@/components/subscriptions/subscriptions-types';
import type { SubscriptionStatsSummary } from '@/components/subscriptions/SubscriptionsStatsBar';

export interface SubscriptionNotice {
  kind: 'success' | 'warn' | 'error';
  text: string;
}

interface SubscriptionsHeaderAndFiltersProps {
  stats: SubscriptionStatsSummary;
  notice: SubscriptionNotice | null;
  onDismissNotice: () => void;
  activeTab: SubscriptionTab;
  onTabChange: (tab: SubscriptionTab) => void;
  search: string;
  onSearchChange: (val: string) => void;
  panelFilter: string;
  onPanelFilterChange: (val: string) => void;
  screensFilter: string;
  onScreensFilterChange: (val: string) => void;
  sortBy: SubscriptionSort;
  onSortByChange: (val: SubscriptionSort) => void;
  loading: boolean;
  onRefresh: () => void;
  onExportCsv: () => void;
  onOpenCreate: () => void;
}

function NoticeBanner({
  notice,
  onDismiss,
}: {
  notice: SubscriptionNotice;
  onDismiss: () => void;
}) {
  const palette =
    notice.kind === 'success'
      ? {
          background: 'rgba(34,197,94,0.1)',
          border: '1px solid rgba(34,197,94,0.3)',
          color: '#86efac',
        }
      : notice.kind === 'warn'
        ? {
            background: 'rgba(245,158,11,0.1)',
            border: '1px solid rgba(245,158,11,0.3)',
            color: '#fcd34d',
          }
        : {
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.3)',
            color: '#fca5a5',
          };

  return (
    <div
      style={{
        padding: '0.75rem 1rem',
        marginBottom: '1rem',
        borderRadius: '0.5rem',
        fontSize: '0.88rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        ...palette,
      }}
    >
      {notice.kind === 'success' ? (
        <Check size={16} />
      ) : (
        <AlertTriangle size={16} />
      )}
      <span style={{ flex: 1 }}>{notice.text}</span>
      <X
        size={16}
        style={{ cursor: 'pointer', flexShrink: 0 }}
        onClick={onDismiss}
      />
    </div>
  );
}

function CampaignLeadsCallout({
  pendingLeads,
  onOpenDisparos,
}: {
  pendingLeads: number;
  onOpenDisparos: () => void;
}) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '0.75rem 1rem',
        marginBottom: '1rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        borderLeft: '3px solid #a855f7',
        background: 'rgba(168, 85, 247, 0.08)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          fontSize: '0.88rem',
          color: 'var(--text-primary)',
        }}
      >
        <Megaphone size={17} style={{ color: '#c084fc', flexShrink: 0 }} />
        <span>
          <strong>{pendingLeads}</strong>{' '}
          {pendingLeads === 1
            ? 'cliente que veio dos disparos respondeu'
            : 'clientes que vieram dos disparos responderam'}{' '}
          e ainda não está como assinante ativo.
        </span>
      </div>
      <button
        type="button"
        onClick={onOpenDisparos}
        className="btn btn-primary"
        style={{
          padding: '0.4rem 0.85rem',
          fontSize: '0.82rem',
          background: '#9333ea',
        }}
      >
        Ver e marcar quem assinou
      </button>
    </div>
  );
}

function SubscriptionTabsBar({
  stats,
  activeTab,
  onTabChange,
}: {
  stats: SubscriptionStatsSummary;
  activeTab: SubscriptionTab;
  onTabChange: (tab: SubscriptionTab) => void;
}) {
  const tabs: Array<{ id: SubscriptionTab; label: string; count?: number }> = [
    { id: 'all', label: 'Todas', count: stats.total },
    { id: 'active', label: 'Ativas', count: stats.active },
    { id: 'expiring', label: 'Vencendo (3d)', count: stats.expiringSoon },
    { id: 'trial', label: 'Testes', count: stats.trial },
    { id: 'expired', label: 'Vencidas', count: stats.expired },
    { id: 'disparos', label: '📣 Dos Disparos', count: stats.pendingLeads },
  ];

  return (
    <div
      style={{
        display: 'flex',
        gap: '0.4rem',
        marginBottom: '0.9rem',
        flexWrap: 'wrap',
      }}
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        const isDisparos = tab.id === 'disparos';
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            style={{
              padding: '0.45rem 0.9rem',
              borderRadius: '999px',
              fontSize: '0.83rem',
              fontWeight: active ? 700 : 500,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              background: active
                ? isDisparos
                  ? 'rgba(168, 85, 247, 0.2)'
                  : 'rgba(59, 130, 246, 0.18)'
                : 'rgba(255,255,255,0.04)',
              color: active
                ? isDisparos
                  ? '#d8b4fe'
                  : '#60a5fa'
                : 'var(--text-secondary)',
              border: active
                ? isDisparos
                  ? '1px solid rgba(168, 85, 247, 0.45)'
                  : '1px solid rgba(59, 130, 246, 0.45)'
                : '1px solid var(--border)',
            }}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '0 0.4rem',
                  borderRadius: '999px',
                  background: active
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(255,255,255,0.07)',
                }}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function SubscriptionsHeaderAndFilters(
  props: SubscriptionsHeaderAndFiltersProps
) {
  const {
    stats,
    notice,
    onDismissNotice,
    activeTab,
    onTabChange,
    search,
    onSearchChange,
    panelFilter,
    onPanelFilterChange,
    screensFilter,
    onScreensFilterChange,
    sortBy,
    onSortByChange,
    loading,
    onRefresh,
    onExportCsv,
    onOpenCreate,
  } = props;

  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.25rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1
            style={{
              fontSize: '1.4rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <CalendarClock size={22} /> Assinaturas
          </h1>
          <p
            style={{
              color: 'var(--text-secondary)',
              fontSize: '0.88rem',
              marginTop: '0.25rem',
            }}
          >
            Gestão completa de clientes, vencimentos, renovações e conversões
            vindas dos disparos.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onRefresh}
            className="btn btn-secondary"
            disabled={loading}
            title="Atualizar lista"
          >
            <RefreshCw size={15} /> Atualizar
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="btn btn-secondary"
            disabled={stats.total === 0}
            title="Exportar assinaturas para CSV"
          >
            <Download size={15} /> Exportar CSV
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="btn btn-primary"
          >
            <Plus size={16} /> Nova Assinatura
          </button>
        </div>
      </div>

      {stats.pendingLeads > 0 && activeTab !== 'disparos' && (
        <CampaignLeadsCallout
          pendingLeads={stats.pendingLeads}
          onOpenDisparos={() => onTabChange('disparos')}
        />
      )}

      {notice && <NoticeBanner notice={notice} onDismiss={onDismissNotice} />}

      <SubscriptionTabsBar
        stats={stats}
        activeTab={activeTab}
        onTabChange={onTabChange}
      />

      <div
        style={{
          display: 'flex',
          gap: '0.65rem',
          marginBottom: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', flex: '1', minWidth: '220px' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '0.75rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#6b7280',
            }}
          />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por nome, telefone, usuário, plano ou campanha..."
            className="input-control"
            style={{ paddingLeft: '2.25rem' }}
          />
        </div>

        {activeTab !== 'disparos' && (
          <>
            <select
              value={panelFilter}
              onChange={(e) => onPanelFilterChange(e.target.value)}
              className="input-control"
              style={{ width: 'auto' }}
            >
              <option value="all">Todos os painéis</option>
              <option value="painel_plus">Painel Plus</option>
              <option value="smartplay">SmartPlay</option>
            </select>

            <select
              value={screensFilter}
              onChange={(e) => onScreensFilterChange(e.target.value)}
              className="input-control"
              style={{ width: 'auto' }}
            >
              <option value="all">Todas as telas</option>
              <option value="1">1 tela</option>
              <option value="2">2 telas</option>
              <option value="3+">3+ telas</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                onSortByChange(e.target.value as SubscriptionSort)
              }
              className="input-control"
              style={{ width: 'auto' }}
            >
              <option value="expiry_asc">Ordenar: Vencimento</option>
              <option value="recent">Ordenar: Mais recentes</option>
              <option value="name_asc">Ordenar: Nome (A-Z)</option>
              <option value="status">Ordenar: Status</option>
            </select>
          </>
        )}
      </div>
    </>
  );
}
