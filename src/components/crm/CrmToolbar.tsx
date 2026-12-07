'use client';

import React from 'react';
import { Filter, Plus, Search, Settings, X } from 'lucide-react';

export function CrmToolbar({
  searchTerm,
  onSearchChange,
  selectedTagFilter,
  onTagFilterChange,
  allTags,
  onNewLead,
  onToggleConfig,
}: {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  selectedTagFilter: string;
  onTagFilterChange: (val: string) => void;
  allTags: string[];
  onNewLead: () => void;
  onToggleConfig: () => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.85rem',
        marginBottom: '1.25rem',
        padding: '0.75rem 1rem',
        borderRadius: 12,
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.05)',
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

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <button
          type="button"
          onClick={onNewLead}
          className="btn btn-primary"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontSize: '0.84rem',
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
            fontSize: '0.84rem',
            padding: '0.45rem 0.9rem',
          }}
        >
          <Settings size={15} />
          Estágios do Funil
        </button>
      </div>
    </div>
  );
}
