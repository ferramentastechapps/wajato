'use client';

import React, { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Flame, Plus, Users } from 'lucide-react';
import CreateWarmupModal from '@/components/warmup/CreateWarmupModal';
import CreateWarmupPoolModal from '@/components/warmup/CreateWarmupPoolModal';
import EditWarmupModal from '@/components/warmup/EditWarmupModal';
import WarmupChatViewer from '@/components/warmup/WarmupChatViewer';
import ChipHealthDashboard from '@/components/warmup/ChipHealthDashboard';
import { useWarmupDashboard } from '@/components/warmup/useWarmupDashboard';
import { WarmupStatsOverview } from '@/components/warmup/WarmupStatsOverview';
import { WarmupChipGroupCard } from '@/components/warmup/WarmupChipGroupCard';
import { WarmupChipSortToolbar } from '@/components/warmup/WarmupChipSortToolbar';
import { WarmupPoolCard } from '@/components/warmup/WarmupPoolCard';
import { ChipCapacityModal } from '@/components/warmup/ChipCapacityModal';

export default function WarmupPage() {
  const [activeTab, setActiveTab] = useState<'single' | 'pool' | 'chips'>(
    'single'
  );
  const [selectedInstanceForNewCampaign, setSelectedInstanceForNewCampaign] =
    useState<string | null>(null);
  const [editingCapacityInst, setEditingCapacityInst] = useState<{
    name: string;
    currentBase: number;
    currentToday: number;
  } | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPoolModalOpen, setIsPoolModalOpen] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(
    null
  );
  const [selectedCampaign, setSelectedCampaign] = useState<string | null>(null);
  const [, setSelectedPool] = useState<string | null>(null);
  const [expandedChips, setExpandedChips] = useState<Set<string>>(new Set());

  const {
    campaigns,
    pools,
    instances,
    loading,
    actionLoading,
    apiKeyConfigured,
    campaignsByChip,
    sortBy,
    setSortBy,
    fetchCampaigns,
    fetchPools,
    handleQuickAction,
    handleDeleteCampaign,
    handlePoolQuickAction,
    handleDeletePool,
    handleSaveCapacity,
  } = useWarmupDashboard();

  const toggleChip = (instanceName: string) => {
    setExpandedChips((prev) => {
      const next = new Set(prev);
      if (next.has(instanceName)) next.delete(instanceName);
      else next.add(instanceName);
      return next;
    });
  };

  const toggleAllChips = () => {
    if (expandedChips.size > 0) {
      setExpandedChips(new Set());
    } else {
      setExpandedChips(new Set(campaignsByChip.map((c) => c.instanceName)));
    }
  };

  const onlineChipCount = campaignsByChip.filter(({ instanceName }) => {
    const inst = instances.find((i) => i.name === instanceName);
    return inst?.status === 'CONNECTED';
  }).length;
  const offlineChipCount = campaignsByChip.length - onlineChipCount;

  return (
    <AppLayout title="Aquecimento IA">
      <div className="page-header">
        <div>
          <h1
            className="page-title"
            style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}
          >
            <Flame style={{ color: '#f59e0b' }} size={24} />
            Aquecimento de Chips (WhatsApp)
          </h1>
          <p className="page-description">
            Evite banimentos simulando comportamento humano realista com atrasos
            gaussianos, rest periods e variação de conteúdo.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {activeTab === 'pool' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIsPoolModalOpen(true)}
            >
              <Users size={16} />
              <span>Novo Grupo Mútuo (P2P)</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIsModalOpen(true)}
            >
              <Plus size={16} />
              <span>Novo Ciclo Individual</span>
            </button>
          )}
        </div>
      </div>

      <WarmupStatsOverview
        activeTab={activeTab}
        onTabChange={setActiveTab}
        campaigns={campaigns}
        pools={pools}
        apiKeyConfigured={apiKeyConfigured}
      />

      {activeTab === 'chips' ? (
        <ChipHealthDashboard />
      ) : loading ? (
        <div
          className="card-glass"
          style={{
            textAlign: 'center',
            padding: '4rem',
            color: 'var(--text-muted)',
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              border: '3px solid rgba(59, 130, 246, 0.15)',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          <span>Carregando dados de aquecimento...</span>
        </div>
      ) : activeTab === 'single' ? (
        instances.length === 0 ? (
          <div
            className="card-glass"
            style={{ textAlign: 'center', padding: '4rem 2rem' }}
          >
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📱</div>
            <h3 style={{ margin: '0 0 0.5rem', color: 'var(--text-primary)' }}>
              Nenhuma instância conectada
            </h3>
            <p
              style={{
                color: 'var(--text-muted)',
                fontSize: '0.9rem',
                margin: '0 0 1.5rem',
              }}
            >
              Conecte uma instância de WhatsApp primeiro na aba Conexões para
              começar.
            </p>
            <a
              href="/connections"
              className="btn btn-primary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              Ir para Conexões
            </a>
          </div>
        ) : campaigns.length === 0 ? (
          <div
            className="card-glass"
            style={{ textAlign: 'center', padding: '4rem 2rem' }}
          >
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔥</div>
            <h3 style={{ margin: '0 0 0.5rem', color: 'var(--text-primary)' }}>
              Nenhum ciclo de aquecimento individual
            </h3>
            <p
              style={{
                color: 'var(--text-muted)',
                fontSize: '0.9rem',
                margin: '0 0 1.5rem',
              }}
            >
              Crie o primeiro ciclo individual para começar.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              style={{
                margin: '0 auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
              onClick={() => {
                setSelectedInstanceForNewCampaign(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={18} />
              <span>Iniciar Aquecimento</span>
            </button>
          </div>
        ) : (
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
          >
            <WarmupChipSortToolbar
              totalChips={campaignsByChip.length}
              onlineCount={onlineChipCount}
              offlineCount={offlineChipCount}
              sortBy={sortBy}
              hasExpandedChips={expandedChips.size > 0}
              onSortChange={setSortBy}
              onToggleAll={toggleAllChips}
            />

            {campaignsByChip.map(({ instanceName, ownCampaigns, summary }) => (
              <WarmupChipGroupCard
                key={instanceName}
                instanceName={instanceName}
                ownCampaigns={ownCampaigns}
                summary={summary}
                inst={instances.find((i) => i.name === instanceName)}
                instances={instances}
                isCollapsed={!expandedChips.has(instanceName)}
                actionLoading={actionLoading}
                onToggleCollapse={() => toggleChip(instanceName)}
                onEditCapacity={(currentBase, currentToday) =>
                  setEditingCapacityInst({
                    name: instanceName,
                    currentBase,
                    currentToday,
                  })
                }
                onNewCampaign={() => {
                  setSelectedInstanceForNewCampaign(instanceName);
                  setIsModalOpen(true);
                }}
                onSelectCampaign={setSelectedCampaign}
                onEditCampaign={setEditingCampaignId}
                onQuickAction={handleQuickAction}
                onDeleteCampaign={handleDeleteCampaign}
              />
            ))}
          </div>
        )
      ) : pools.length === 0 ? (
        <div
          className="card-glass"
          style={{ textAlign: 'center', padding: '4rem 2rem' }}
        >
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>👥</div>
          <h3 style={{ margin: '0 0 0.5rem', color: 'var(--text-primary)' }}>
            Nenhum grupo de aquecimento mútuo (P2P)
          </h3>
          <p
            style={{
              color: 'var(--text-muted)',
              fontSize: '0.9rem',
              margin: '0 0 1.5rem',
            }}
          >
            Selecione múltiplos chips conectados para que eles conversem entre
            si automaticamente.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsPoolModalOpen(true)}
          >
            <Plus size={16} />
            Criar Grupo de Aquecimento
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: '1rem',
          }}
        >
          {pools.map((pool) => (
            <WarmupPoolCard
              key={pool.id}
              pool={pool}
              isLoading={actionLoading === pool.id}
              onSelectPool={setSelectedPool}
              onQuickAction={handlePoolQuickAction}
              onDeletePool={handleDeletePool}
            />
          ))}
        </div>
      )}

      {isModalOpen && (
        <CreateWarmupModal
          initialSourceInstance={selectedInstanceForNewCampaign || undefined}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedInstanceForNewCampaign(null);
          }}
          onCreated={() => {
            setIsModalOpen(false);
            setSelectedInstanceForNewCampaign(null);
            fetchCampaigns();
          }}
        />
      )}

      {isPoolModalOpen && (
        <CreateWarmupPoolModal
          onClose={() => setIsPoolModalOpen(false)}
          onCreated={() => {
            setIsPoolModalOpen(false);
            fetchPools();
          }}
        />
      )}

      {editingCampaignId && (
        <EditWarmupModal
          campaignId={editingCampaignId}
          onClose={() => setEditingCampaignId(null)}
          onUpdated={() => {
            setEditingCampaignId(null);
            fetchCampaigns();
          }}
        />
      )}

      {selectedCampaign && (
        <WarmupChatViewer
          campaignId={selectedCampaign}
          instances={instances}
          onClose={() => setSelectedCampaign(null)}
          onStatusChange={fetchCampaigns}
        />
      )}

      {editingCapacityInst && (
        <ChipCapacityModal
          key={editingCapacityInst.name}
          instanceName={editingCapacityInst.name}
          initialBaseLimit={editingCapacityInst.currentBase}
          onClose={() => setEditingCapacityInst(null)}
          onSave={handleSaveCapacity}
        />
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.3); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </AppLayout>
  );
}
