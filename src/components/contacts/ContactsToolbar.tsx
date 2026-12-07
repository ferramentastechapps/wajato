'use client';

import React from 'react';
import {
  ArrowRight,
  Download,
  FolderPlus,
  Layers,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ContactGroup } from './contacts-types';

interface ContactsToolbarProps {
  groups: ContactGroup[];
  statusFilter: string;
  onStatusFilterChange: (v: string) => void;
  selectedGroupFilter: string;
  onGroupFilterChange: (v: string) => void;
  search: string;
  onSearchChange: (v: string) => void;
  selectedCount: number;
  onClearSelection: () => void;
  onOpenAddContact: () => void;
  onOpenAddGroup: () => void;
  onOpenImportCSV: () => void;
  onOpenImportWA: () => void;
  onOpenSanitize: (scope: 'all' | 'selected') => void;
  onExportCSV: () => void;
  onOpenDuplicates: () => void;
  onOpenBulkDelete: () => void;
  onOpenMoveGroup: () => void;
  onDeleteSelected: () => void;
}

export function ContactsToolbar(props: ContactsToolbarProps) {
  return (
    <div
      className="card-glass"
      style={{ marginBottom: '1.25rem', padding: '1.25rem 1.5rem' }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button onClick={props.onOpenAddContact} className="btn btn-primary">
            <Plus size={15} /> Novo Contato
          </button>
          <button onClick={props.onOpenAddGroup} className="btn btn-secondary">
            <FolderPlus size={15} /> Criar Grupo
          </button>
          <button onClick={props.onOpenImportCSV} className="btn btn-secondary">
            <Upload size={15} /> Importar CSV
          </button>
          <button
            id="btn-import-whatsapp"
            onClick={props.onOpenImportWA}
            className="btn btn-secondary"
            style={{
              color: '#3b82f6',
              borderColor: 'rgba(59, 130, 246,0.3)',
              background: 'rgba(59, 130, 246,0.06)',
            }}
          >
            <Smartphone size={15} /> Importar do WhatsApp
          </button>
          <button
            onClick={() =>
              props.onOpenSanitize(props.selectedCount > 0 ? 'selected' : 'all')
            }
            className="btn btn-secondary"
            style={{
              color: '#10b981',
              borderColor: 'rgba(16,185,129,0.3)',
              background: 'rgba(16,185,129,0.06)',
            }}
            title="Validar se os números possuem conta ativa no WhatsApp"
          >
            <ShieldCheck size={15} /> Validar WhatsApp (Lote)
          </button>
          <button
            onClick={props.onExportCSV}
            className="btn btn-secondary"
            title="Exportar contatos filtrados como CSV"
          >
            <Download size={15} /> Exportar CSV
          </button>
          <button
            onClick={props.onOpenDuplicates}
            className="btn btn-secondary"
            title="Analisar duplicatas"
          >
            <Layers size={15} /> Duplicatas
          </button>
          <button
            onClick={props.onOpenBulkDelete}
            className="btn btn-secondary"
            style={{
              color: '#ef4444',
              borderColor: 'rgba(239,68,68,0.2)',
            }}
          >
            <Trash2 size={15} /> Excluir em Massa
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '0.6rem',
            alignItems: 'center',
            flex: 1,
            maxWidth: 560,
            flexWrap: 'wrap',
          }}
        >
          <select
            value={props.statusFilter}
            onChange={(e) => props.onStatusFilterChange(e.target.value)}
            className="input-control"
            style={{ maxWidth: 160, padding: '0.45rem' }}
          >
            <option value="">Todos</option>
            <option value="active">✅ Ativos</option>
            <option value="optout">🚫 Opt-Out</option>
            <option value="no_whatsapp">❌ Sem WhatsApp</option>
          </select>
          <select
            value={props.selectedGroupFilter}
            onChange={(e) => props.onGroupFilterChange(e.target.value)}
            className="input-control"
            style={{ maxWidth: 180, padding: '0.45rem' }}
          >
            <option value="">Todos os Grupos</option>
            {props.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g._count?.contacts || 0})
              </option>
            ))}
          </select>
          <div style={{ position: 'relative', flex: 1, minWidth: 140 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: '0.7rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
              }}
            />
            <input
              type="text"
              placeholder="Buscar por nome, telefone ou tag..."
              className="input-control"
              style={{ padding: '0.45rem 0.75rem 0.45rem 2.1rem' }}
              value={props.search}
              onChange={(e) => props.onSearchChange(e.target.value)}
            />
          </div>
        </div>
      </div>

      {props.selectedCount > 0 && (
        <div
          style={{
            marginTop: '1rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            gap: '0.75rem',
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.85rem', color: '#9ca3af' }}>
            <strong style={{ color: '#3b82f6' }}>{props.selectedCount}</strong>{' '}
            selecionado(s)
          </span>
          <button
            onClick={() => props.onOpenSanitize('selected')}
            className="btn btn-secondary"
            style={{
              fontSize: '0.8rem',
              padding: '0.3rem 0.8rem',
              color: '#10b981',
              borderColor: 'rgba(16,185,129,0.3)',
            }}
          >
            <ShieldCheck size={13} /> Validar WhatsApp ({props.selectedCount})
          </button>
          <button
            onClick={props.onOpenMoveGroup}
            className="btn btn-secondary"
            style={{ fontSize: '0.8rem', padding: '0.3rem 0.8rem' }}
          >
            <ArrowRight size={13} /> Mover para Grupo
          </button>
          <button
            onClick={props.onDeleteSelected}
            className="btn btn-danger"
            style={{ fontSize: '0.8rem', padding: '0.3rem 0.8rem' }}
          >
            <Trash2 size={13} /> Excluir ({props.selectedCount})
          </button>
          <button
            onClick={props.onClearSelection}
            className="btn btn-secondary"
            style={{
              fontSize: '0.8rem',
              padding: '0.3rem 0.8rem',
              marginLeft: 'auto',
            }}
          >
            <X size={13} /> Limpar seleção
          </button>
        </div>
      )}
    </div>
  );
}
