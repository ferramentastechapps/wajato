'use client';

import React, { useMemo, useState } from 'react';
import { History, Plus, RefreshCw, Smartphone, X } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { ConnectionsFilterBar } from '@/components/connections/ConnectionsFilterBar';
import {
  ConnectionsEmptyState,
  ConnectionsFilteredEmptyState,
  ConnectionsGrid,
} from '@/components/connections/ConnectionsGrid';
import {
  computeConnectionFilterCounts,
  DEFAULT_CONNECTIONS_FILTERS,
  filterAndSortInstances,
  type ConnectionsFilterState,
} from '@/components/connections/connections-filters';
import { DisconnectionAnalysisModal } from '@/components/connections/DisconnectionAnalysisModal';
import { EditProfileModal } from '@/components/connections/EditProfileModal';
import { NewInstanceModal } from '@/components/connections/NewInstanceModal';
import { ProtectionOverview } from '@/components/connections/ProtectionOverview';
import type { Instance } from '@/components/connections/connections-types';
import { useConnectionsData } from '@/components/connections/useConnectionsData';

function ConnectionsStyles() {
  return (
    <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.2); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes scaleUp {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
  );
}

function ReconnectBanner({
  feedback,
  onClose,
}: {
  feedback: NonNullable<
    ReturnType<typeof useConnectionsData>['reconnectFeedback']
  >;
  onClose: () => void;
}) {
  const palette =
    feedback.type === 'success'
      ? { bg: 'rgba(16,185,129,0.12)', border: '#10b981', text: '#6ee7b7' }
      : feedback.type === 'warning'
        ? { bg: 'rgba(245,158,11,0.12)', border: '#f59e0b', text: '#fcd34d' }
        : { bg: 'rgba(239,68,68,0.12)', border: '#ef4444', text: '#fca5a5' };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        padding: '0.75rem 1rem',
        marginBottom: '1rem',
        borderRadius: '0.75rem',
        background: palette.bg,
        border: `1px solid ${palette.border}40`,
        color: palette.text,
        fontSize: '0.875rem',
      }}
    >
      <span>{feedback.message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar aviso"
        style={{
          background: 'transparent',
          border: 'none',
          color: 'inherit',
          cursor: 'pointer',
          padding: '0.2rem',
          display: 'flex',
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
}

function ConnectionsHeader({
  hasInstances,
  disconnectedCount,
  reconnectingAll,
  onReconnectAll,
  onOpenDisconnectionHistory,
  onOpenCreate,
}: {
  hasInstances: boolean;
  disconnectedCount: number;
  reconnectingAll: boolean;
  onReconnectAll: () => void;
  onOpenDisconnectionHistory: () => void;
  onOpenCreate: () => void;
}) {
  const reconnectLabel = reconnectingAll
    ? 'Reconectando...'
    : disconnectedCount > 0
      ? `Reconectar Chips (${disconnectedCount})`
      : 'Reconectar Chips';

  return (
    <div className="page-header">
      <div>
        <h1
          className="page-title"
          style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}
        >
          <Smartphone style={{ color: '#10b981' }} size={24} />
          Conexões WhatsApp
        </h1>
        <p className="page-description">
          Gerencie múltiplos chips com proteção anti-ban inteligente.
        </p>
      </div>
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onOpenDisconnectionHistory}
          title="Ver histórico de desconexões e quantos disparos cada chip fez antes de cair"
        >
          <History size={16} />
          <span>Histórico de Quedas</span>
        </button>
        {hasInstances && (
          <button
            className="btn btn-secondary"
            onClick={onReconnectAll}
            disabled={reconnectingAll}
            title="Reinicia o gateway Evolution e reconecta chips desconectados sem precisar de novo QR code"
          >
            <RefreshCw size={16} className={reconnectingAll ? 'spin' : ''} />
            <span>{reconnectLabel}</span>
          </button>
        )}
        <button className="btn btn-primary" onClick={onOpenCreate}>
          <Plus size={18} />
          <span>Nova Conexão</span>
        </button>
      </div>
    </div>
  );
}

function ConnectionsBody({
  data,
  filteredInstances,
  onOpenCreate,
  onClearFilters,
  onEditProfile,
  onOpenDisconnectionHistory,
}: {
  data: ReturnType<typeof useConnectionsData>;
  filteredInstances: Instance[];
  onOpenCreate: () => void;
  onClearFilters: () => void;
  onEditProfile: (inst: Instance) => void;
  onOpenDisconnectionHistory: (instanceName: string) => void;
}) {
  if (data.loading && data.instances.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <div style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.5)' }}>
          Buscando chips conectados...
        </div>
      </div>
    );
  }
  if (data.instances.length === 0) {
    return <ConnectionsEmptyState onCreateClick={onOpenCreate} />;
  }
  if (filteredInstances.length === 0) {
    return <ConnectionsFilteredEmptyState onClearFilters={onClearFilters} />;
  }
  return (
    <ConnectionsGrid
      instances={filteredInstances}
      data={data}
      onEditProfile={onEditProfile}
      onOpenDisconnectionHistory={onOpenDisconnectionHistory}
    />
  );
}

export default function ConnectionsPage() {
  const data = useConnectionsData();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProfileInstance, setEditingProfileInstance] =
    useState<Instance | null>(null);
  const [disconnectionHistoryChip, setDisconnectionHistoryChip] = useState<
    string | null
  >(null);
  const [filters, setFilters] = useState<ConnectionsFilterState>(
    DEFAULT_CONNECTIONS_FILTERS
  );

  const toggleOverrides = useMemo(
    () => ({
      allowCampaignsState: data.allowCampaignsState,
      isOfficialState: data.isOfficialState,
      autoWarmupState: data.autoWarmupState,
    }),
    [data.allowCampaignsState, data.isOfficialState, data.autoWarmupState]
  );

  const filterCounts = useMemo(
    () => computeConnectionFilterCounts(data.instances, toggleOverrides),
    [data.instances, toggleOverrides]
  );

  const filteredInstances = useMemo(
    () => filterAndSortInstances(data.instances, filters, toggleOverrides),
    [data.instances, filters, toggleOverrides]
  );

  const disconnectedCount = data.instances.filter(
    (i) => i.status !== 'CONNECTED'
  ).length;

  const openCreateModal = () => {
    void data.fetchAvailableProxies();
    setIsModalOpen(true);
  };

  return (
    <AppLayout title="Conexões WhatsApp">
      <ConnectionsHeader
        hasInstances={data.instances.length > 0}
        disconnectedCount={disconnectedCount}
        reconnectingAll={data.reconnectingAll}
        onReconnectAll={data.handleReconnectAll}
        onOpenDisconnectionHistory={() => setDisconnectionHistoryChip('')}
        onOpenCreate={openCreateModal}
      />

      {data.reconnectFeedback && (
        <ReconnectBanner
          feedback={data.reconnectFeedback}
          onClose={data.clearReconnectFeedback}
        />
      )}

      <ProtectionOverview
        instances={data.instances}
        onRefreshInstances={data.fetchInstances}
      />

      {data.instances.length > 0 && (
        <ConnectionsFilterBar
          filters={filters}
          onChange={setFilters}
          totalCount={data.instances.length}
          filteredCount={filteredInstances.length}
          counts={filterCounts}
        />
      )}

      <ConnectionsBody
        data={data}
        filteredInstances={filteredInstances}
        onOpenCreate={openCreateModal}
        onClearFilters={() =>
          setFilters({ ...DEFAULT_CONNECTIONS_FILTERS, sortBy: filters.sortBy })
        }
        onEditProfile={setEditingProfileInstance}
        onOpenDisconnectionHistory={(name) => setDisconnectionHistoryChip(name)}
      />

      {isModalOpen && (
        <NewInstanceModal
          availableProxies={data.availableProxies}
          onClose={() => setIsModalOpen(false)}
          onCreated={async () => {
            setIsModalOpen(false);
            await data.fetchInstances();
            await data.fetchAvailableProxies();
          }}
        />
      )}

      {editingProfileInstance && (
        <EditProfileModal
          instance={editingProfileInstance}
          onClose={() => setEditingProfileInstance(null)}
          onSaved={async () => {
            setEditingProfileInstance(null);
            await data.fetchInstances();
          }}
        />
      )}

      {disconnectionHistoryChip !== null && (
        <DisconnectionAnalysisModal
          initialInstanceName={disconnectionHistoryChip}
          onClose={() => setDisconnectionHistoryChip(null)}
        />
      )}

      <ConnectionsStyles />
    </AppLayout>
  );
}
