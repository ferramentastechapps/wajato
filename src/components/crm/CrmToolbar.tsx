'use client';

import React from 'react';
import {
  Filter,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  X,
} from 'lucide-react';
import type { FunnelQuickFilter } from './crm-types';

const QUICK_FILTERS: Array<{ id: FunnelQuickFilter; label: string }> = [
  { id: 'ALL', label: 'Todos' },
  { id: 'MESSAGE_SENT', label: 'Receberam Msg' },
  { id: 'REPLIED', label: 'Responderam' },
  { id: 'TRIAL_ACTIVE', label: 'Em Teste' },
  { id: 'TRIAL_EXPIRED', label: 'Teste Vencido (Recuperar)' },
  { id: 'SIGNED_UP', label: 'Assinaram' },
];

export function CrmToolbar({
  searchTerm,
  onSearchChange,
  selectedTagFilter,
  onTagFilterChange,
  quickFilter,
  onQuickFilterChange,
  allTags,
  isSyncing,
  onSyncPipeline,
  onOpenRemarketing,
  onNewLead,
  onToggleConfig,
}: {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  selectedTagFilter: string;
  onTagFilterChange: (val: string) => void;
  quickFilter: FunnelQuickFilter;
  onQuickFilterChange: (val: FunnelQuickFilter) => void;
  allTags: string[];
  isSyncing: boolean;
  onSyncPipeline: () => void;
  onOpenRemarketing: () => void;
  onNewLead: () => void;
  onToggleConfig: () => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        marginBottom: '1.25rem',
        padding: '0.85rem 1rem',
        borderRadius: 12,
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.05)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            flex: 1,
            minWidth: '280px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ position: 'relative', flex: 1, minWidth: '200px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#9ca3af',
              }}
            />
            <input
              type="text"
              placeholder="Buscar por nome, telefone, tag ou anotação..."
              className="input-control"
              style={{
                paddingLeft: '2.3rem',
                width: '100%',
                fontSize: '0.84rem',
              }}
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
            />
            {searchTerm && (
              <X
                size={14}
                onClick={() => onSearchChange('')}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  cursor: 'pointer',
                  color: '#9ca3af',
                }}
              />
            )}
          </div>

          {allTags.length > 0 && (
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Filter size={15} color="#9ca3af" />
              <select
                className="input-control"
                style={{
                  width: 'auto',
                  fontSize: '0.84rem',
                  padding: '0.4rem 0.8rem',
                }}
                value={selectedTagFilter}
                onChange={(e) => onTagFilterChange(e.target.value)}
              >
                <option value="">Todas as Tags ({allTags.length})</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    🏷️ {t}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={onSyncPipeline}
            disabled={isSyncing}
            className="btn btn-secondary"
            title="Classificar automaticamente leads nas fases do funil (disparos, respostas, testes, assinaturas)"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.82rem',
              padding: '0.45rem 0.85rem',
              borderColor: 'rgba(59, 130, 246, 0.3)',
              color: '#93c5fd',
            }}
          >
            <RefreshCw
              size={14}
              style={{
                animation: isSyncing ? 'spin 1s linear infinite' : 'none',
              }}
            />
            {isSyncing ? 'Sincronizando...' : 'Sincronizar Funil'}
          </button>

          <button
            type="button"
            onClick={onOpenRemarketing}
            className="btn"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.82rem',
              padding: '0.45rem 0.9rem',
              background: 'rgba(249, 115, 22, 0.16)',
              border: '1px solid rgba(249, 115, 22, 0.35)',
              color: '#fdba74',
              fontWeight: 600,
            }}
          >
            <Megaphone size={15} />
            Remarketing / Recuperação
          </button>

          <button
            type="button"
            onClick={onNewLead}
            className="btn btn-primary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.82rem',
              padding: '0.45rem 0.9rem',
            }}
          >
            <Plus size={16} />
            Novo Lead
          </button>

          <button
            type="button"
            onClick={onToggleConfig}
            className="btn btn-secondary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.82rem',
              padding: '0.45rem 0.9rem',
            }}
          >
            <Settings size={15} />
            Estágios do Funil
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            fontSize: '0.72rem',
            color: '#9ca3af',
            fontWeight: 600,
            marginRight: '0.25rem',
          }}
        >
          Filtro rápido:
        </span>
        {QUICK_FILTERS.map((f) => {
          const active = quickFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onQuickFilterChange(f.id)}
              style={{
                fontSize: '0.74rem',
                fontWeight: active ? 700 : 500,
                padding: '0.24rem 0.65rem',
                borderRadius: '999px',
                cursor: 'pointer',
                background: active
                  ? 'rgba(59, 130, 246, 0.2)'
                  : 'rgba(255,255,255,0.03)',
                border: active
                  ? '1px solid rgba(59, 130, 246, 0.45)'
                  : '1px solid rgba(255,255,255,0.08)',
                color: active ? '#93c5fd' : '#cbd5e1',
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
