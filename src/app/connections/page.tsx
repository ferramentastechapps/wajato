'use client';

import React, { useState } from 'react';
import { Plus, Smartphone } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { EditProfileModal } from '@/components/connections/EditProfileModal';
import { InstanceCard } from '@/components/connections/InstanceCard';
import { NewInstanceModal } from '@/components/connections/NewInstanceModal';
import { ProtectionOverview } from '@/components/connections/ProtectionOverview';
import type { Instance } from '@/components/connections/connections-types';
import { useConnectionsData } from '@/components/connections/useConnectionsData';

function ConnectionsEmptyState({
  onCreateClick,
}: {
  onCreateClick: () => void;
}) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '5rem 2rem' }}>
      <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📱</div>
      <h3 style={{ margin: '0 0 0.5rem', color: 'rgba(255,255,255,0.8)' }}>
        Nenhuma conexão de WhatsApp ativa
      </h3>
      <p
        style={{
          color: 'rgba(255,255,255,0.4)',
          fontSize: '0.9rem',
          margin: '0 0 1.5rem',
        }}
      >
        Para começar a aquecer ou enviar mensagens, crie e conecte sua primeira
        instância de chip.
      </p>
      <button className="btn btn-primary" onClick={onCreateClick}>
        <Plus size={16} />
        Cadastrar Primeiro Chip
      </button>
    </div>
  );
}

function ConnectionsGrid({
  data,
  onEditProfile,
}: {
  data: ReturnType<typeof useConnectionsData>;
  onEditProfile: (inst: Instance) => void;
}) {
  const clearPairingCode = (instanceName: string) => {
    data.setPairingCodes((prev) => {
      const { [instanceName]: _removed, ...rest } = prev;
      return rest;
    });
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(370px, 100%), 1fr))',
        gap: '1.25rem',
      }}
    >
      {data.instances.map((inst) => (
        <InstanceCard
          key={inst.id}
          inst={inst}
          companies={data.companies}
          actionLoading={data.actionLoading}
          pairingCode={data.pairingCodes[inst.name]}
          isPairLoading={Boolean(data.pairingLoading[inst.name])}
          pairError={data.pairingErrors[inst.name]}
          savingCompany={Boolean(data.savingCompany[inst.name])}
          allowCampaignsOverride={data.allowCampaignsState[inst.name]}
          savingAllowCampaigns={Boolean(data.savingAllowCampaigns[inst.name])}
          isOfficialOverride={data.isOfficialState[inst.name]}
          savingIsOfficial={Boolean(data.savingIsOfficial[inst.name])}
          autoWarmupOverride={data.autoWarmupState[inst.name]}
          savingAutoWarmup={Boolean(data.savingAutoWarmup[inst.name])}
          onOpenEditProfile={onEditProfile}
          onUpdateProxy={data.handleUpdateProxy}
          onSavedProtection={data.fetchInstances}
          onToggleAllowCampaigns={(next) =>
            data.handleToggleAllowCampaigns(inst.name, next)
          }
          onToggleIsOfficial={(next) =>
            data.handleToggleIsOfficial(inst.name, next, inst.companyId)
          }
          onToggleAutoWarmup={(next) =>
            data.handleToggleAutoWarmup(inst.name, next)
          }
          onUpdateCompany={(companyId) =>
            data.handleUpdateInstanceCompany(inst.name, companyId)
          }
          onGeneratePairingCode={(phone) =>
            data.handleGeneratePairingCode(inst.name, phone)
          }
          onClearPairingCode={() => clearPairingCode(inst.name)}
          onRefresh={() => data.handleRefresh(inst.name)}
          onForceSync={() => data.handleForceSync(inst.name)}
          onLogout={() => data.handleLogout(inst.name)}
          onDelete={() => data.handleDelete(inst.name)}
        />
      ))}
    </div>
  );
}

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

export default function ConnectionsPage() {
  const data = useConnectionsData();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProfileInstance, setEditingProfileInstance] =
    useState<Instance | null>(null);

  return (
    <AppLayout title="Conexões WhatsApp">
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
        <button
          className="btn btn-primary"
          onClick={() => setIsModalOpen(true)}
        >
          <Plus size={18} />
          <span>Nova Conexão</span>
        </button>
      </div>

      <ProtectionOverview instances={data.instances} />

      {data.loading && data.instances.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <div style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.5)' }}>
            Buscando chips conectados...
          </div>
        </div>
      ) : data.instances.length === 0 ? (
        <ConnectionsEmptyState onCreateClick={() => setIsModalOpen(true)} />
      ) : (
        <ConnectionsGrid
          data={data}
          onEditProfile={setEditingProfileInstance}
        />
      )}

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

      <ConnectionsStyles />
    </AppLayout>
  );
}
