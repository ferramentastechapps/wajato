'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import { InstanceCard } from './InstanceCard';
import type { Instance } from './connections-types';
import type { useConnectionsData } from './useConnectionsData';

export function ConnectionsEmptyState({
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

export function ConnectionsFilteredEmptyState({
  onClearFilters,
}: {
  onClearFilters: () => void;
}) {
  return (
    <div
      className="card-glass"
      style={{ textAlign: 'center', padding: '3rem 2rem' }}
    >
      <p
        style={{
          color: 'var(--text-secondary)',
          fontSize: '0.95rem',
          margin: '0 0 1rem',
        }}
      >
        Nenhum chip encontrado com os filtros selecionados.
      </p>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={onClearFilters}
      >
        Limpar filtros
      </button>
    </div>
  );
}

export function ConnectionsGrid({
  instances,
  data,
  onEditProfile,
  onOpenDisconnectionHistory,
}: {
  instances: Instance[];
  data: ReturnType<typeof useConnectionsData>;
  onEditProfile: (inst: Instance) => void;
  onOpenDisconnectionHistory: (instanceName: string) => void;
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
      {instances.map((inst) => (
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
          onOpenDisconnectionHistory={onOpenDisconnectionHistory}
        />
      ))}
    </div>
  );
}
