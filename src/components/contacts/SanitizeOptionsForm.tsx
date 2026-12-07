'use client';

import React from 'react';
import type { ContactGroup, ContactStats, WAInstance } from './contacts-types';

export function SanitizeOptionsForm({
  instance,
  instances,
  scope,
  groupId,
  groups,
  selectedCount,
  stats,
  action,
  onInstanceChange,
  onScopeChange,
  onGroupIdChange,
  onActionChange,
}: {
  instance: string;
  instances: WAInstance[];
  scope: 'all' | 'group' | 'selected';
  groupId: string;
  groups: ContactGroup[];
  selectedCount: number;
  stats: ContactStats | null;
  action: 'tag_and_optout' | 'optout' | 'tag' | 'delete';
  onInstanceChange: (v: string) => void;
  onScopeChange: (v: 'all' | 'group' | 'selected') => void;
  onGroupIdChange: (v: string) => void;
  onActionChange: (v: 'tag_and_optout' | 'optout' | 'tag' | 'delete') => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="form-group" style={{ margin: 0 }}>
        <label className="form-label" style={{ fontWeight: 600 }}>
          1. Instância do WhatsApp para consulta
        </label>
        <select
          className="input-control"
          value={instance}
          onChange={(e) => onInstanceChange(e.target.value)}
        >
          <option value="">Selecione uma instância conectada...</option>
          {instances.map((i) => (
            <option key={i.name} value={i.name}>
              {i.name} (Conectado)
            </option>
          ))}
        </select>
      </div>

      <div className="form-group" style={{ margin: 0 }}>
        <label className="form-label" style={{ fontWeight: 600 }}>
          2. Quais contatos você quer validar?
        </label>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            marginTop: '0.4rem',
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
              fontSize: '0.85rem',
            }}
          >
            <input
              type="radio"
              name="sanitizeScope"
              checked={scope === 'all'}
              onChange={() => onScopeChange('all')}
            />
            Todos os contatos ativos (
            {stats?.active.toLocaleString() || 'base inteira'})
          </label>
          {selectedCount > 0 && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                cursor: 'pointer',
                fontSize: '0.85rem',
              }}
            >
              <input
                type="radio"
                name="sanitizeScope"
                checked={scope === 'selected'}
                onChange={() => onScopeChange('selected')}
              />
              Apenas os contatos selecionados ({selectedCount})
            </label>
          )}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
              fontSize: '0.85rem',
            }}
          >
            <input
              type="radio"
              name="sanitizeScope"
              checked={scope === 'group'}
              onChange={() => onScopeChange('group')}
            />
            Contatos de um grupo específico
          </label>
        </div>
        {scope === 'group' && (
          <select
            className="input-control"
            style={{ marginTop: '0.5rem' }}
            value={groupId}
            onChange={(e) => onGroupIdChange(e.target.value)}
          >
            <option value="">Selecione o grupo...</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g._count?.contacts || 0})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="form-group" style={{ margin: 0 }}>
        <label className="form-label" style={{ fontWeight: 600 }}>
          3. O que fazer com quem NÃO tiver WhatsApp?
        </label>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            marginTop: '0.4rem',
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
              fontSize: '0.85rem',
            }}
          >
            <input
              type="radio"
              name="sanitizeAction"
              checked={action === 'tag_and_optout'}
              onChange={() => onActionChange('tag_and_optout')}
            />
            <span>
              <strong style={{ color: '#10b981' }}>
                Marcar como Opt-Out + Tag &quot;sem-whatsapp&quot;
              </strong>{' '}
              (Recomendado — impede disparos)
            </span>
          </label>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
              fontSize: '0.85rem',
            }}
          >
            <input
              type="radio"
              name="sanitizeAction"
              checked={action === 'tag'}
              onChange={() => onActionChange('tag')}
            />
            <span>Apenas adicionar tag &quot;sem-whatsapp&quot;</span>
          </label>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
              fontSize: '0.85rem',
            }}
          >
            <input
              type="radio"
              name="sanitizeAction"
              checked={action === 'delete'}
              onChange={() => onActionChange('delete')}
            />
            <span style={{ color: '#ef4444' }}>
              Excluir contatos sem WhatsApp permanentemente
            </span>
          </label>
        </div>
      </div>
    </div>
  );
}
