'use client';

import React from 'react';
import { Check, CheckSquare, Square } from 'lucide-react';
import type { ContactGroup, WAGroup } from './contacts-types';

export function ImportWAStepGroups({
  waLoading,
  waGroups,
  waSelectedGroupJids,
  groups,
  waTargetGroupId,
  waNewGroupName,
  onToggleAll,
  onToggleGroup,
  onTargetGroupChange,
  onNewGroupNameChange,
}: {
  waLoading: boolean;
  waGroups: WAGroup[];
  waSelectedGroupJids: string[];
  groups: ContactGroup[];
  waTargetGroupId: string;
  waNewGroupName: string;
  onToggleAll: () => void;
  onToggleGroup: (jid: string) => void;
  onTargetGroupChange: (id: string) => void;
  onNewGroupNameChange: (name: string) => void;
}) {
  if (waLoading) {
    return (
      <div
        style={{ textAlign: 'center', padding: '2.5rem 0', color: '#6b7280' }}
      >
        <div
          style={{
            width: 32,
            height: 32,
            border: '3px solid rgba(59, 130, 246,0.15)',
            borderTopColor: '#3b82f6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 1rem',
          }}
        />
        <p style={{ margin: 0 }}>Carregando grupos...</p>
      </div>
    );
  }

  const estimated = waGroups
    .filter((g) => waSelectedGroupJids.includes(g.id))
    .reduce((a, g) => a + (g.size || 0), 0);

  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.75rem',
        }}
      >
        <label className="form-label" style={{ margin: 0 }}>
          Grupos ({waGroups.length})
        </label>
        <button
          type="button"
          onClick={onToggleAll}
          className="btn btn-secondary"
          style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}
        >
          {waSelectedGroupJids.length === waGroups.length
            ? 'Desmarcar todos'
            : 'Selecionar todos'}
        </button>
      </div>
      <div
        style={{
          maxHeight: 260,
          overflowY: 'auto',
          border: '1px solid var(--border)',
          borderRadius: 8,
          marginBottom: '1rem',
        }}
      >
        {waGroups.map((g) => {
          const selected = waSelectedGroupJids.includes(g.id);
          return (
            <div
              key={g.id}
              onClick={() => onToggleGroup(g.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.65rem 1rem',
                borderBottom: '1px solid rgba(255,255,255,0.04)',
                cursor: 'pointer',
                background: selected
                  ? 'rgba(59, 130, 246,0.06)'
                  : 'transparent',
                transition: 'background 0.15s',
              }}
            >
              {selected ? (
                <CheckSquare
                  size={16}
                  color="#3b82f6"
                  style={{ flexShrink: 0 }}
                />
              ) : (
                <Square size={16} color="#4b5563" style={{ flexShrink: 0 }} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.875rem',
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {g.subject}
                </p>
                {g.desc && (
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.75rem',
                      color: '#6b7280',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {g.desc}
                  </p>
                )}
              </div>
              {g.size !== null && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    color: '#6b7280',
                    flexShrink: 0,
                  }}
                >
                  {g.size} membros
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div
        style={{
          borderTop: '1px solid var(--border)',
          paddingTop: '1rem',
        }}
      >
        <label className="form-label">Grupo de contatos destino</label>
        <select
          id="wa-target-group-select"
          className="input-control"
          value={waTargetGroupId}
          onChange={(e) => onTargetGroupChange(e.target.value)}
          style={{ marginBottom: '0.5rem' }}
        >
          <option value="">— Criar novo grupo —</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        {!waTargetGroupId && (
          <input
            id="wa-new-group-name"
            type="text"
            className="input-control"
            placeholder="Nome do novo grupo de contatos..."
            value={waNewGroupName}
            onChange={(e) => onNewGroupNameChange(e.target.value)}
          />
        )}
      </div>
      {waSelectedGroupJids.length > 0 && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.6rem 0.9rem',
            background: 'rgba(59, 130, 246,0.07)',
            borderRadius: 8,
            fontSize: '0.82rem',
            color: '#9ca3af',
          }}
        >
          <strong style={{ color: '#3b82f6' }}>
            {waSelectedGroupJids.length}
          </strong>{' '}
          grupo(s) selecionado(s)
          {estimated > 0 && (
            <>
              {' '}
              · ~<strong style={{ color: '#3b82f6' }}>{estimated}</strong>{' '}
              membros estimados
            </>
          )}
        </div>
      )}
    </>
  );
}

export function ImportWAStepResult({
  waLoading,
  waResult,
}: {
  waLoading: boolean;
  waResult: { imported: number; updated: number; total: number } | null;
}) {
  return (
    <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
      {waLoading ? (
        <>
          <div
            style={{
              width: 48,
              height: 48,
              border: '4px solid rgba(59, 130, 246,0.15)',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1.5rem',
            }}
          />
          <p style={{ fontWeight: 600, marginBottom: '0.25rem' }}>
            Importando contatos...
          </p>
          <p style={{ fontSize: '0.82rem', color: '#6b7280' }}>
            Isso pode levar alguns segundos para grupos grandes.
          </p>
        </>
      ) : waResult ? (
        <>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'rgba(16,185,129,0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.25rem',
            }}
          >
            <Check size={28} color="#10b981" />
          </div>
          <p
            style={{
              fontWeight: 700,
              fontSize: '1.1rem',
              marginBottom: '0.5rem',
            }}
          >
            Importação concluída!
          </p>
          <div
            style={{
              display: 'flex',
              gap: '1rem',
              justifyContent: 'center',
              marginTop: '1rem',
              flexWrap: 'wrap',
            }}
          >
            {[
              {
                label: 'Novos contatos',
                value: waResult.imported,
                color: '#10b981',
              },
              {
                label: 'Atualizados',
                value: waResult.updated,
                color: '#60a5fa',
              },
              {
                label: 'Total processado',
                value: waResult.total,
                color: '#9ca3af',
              },
            ].map((s) => (
              <div
                key={s.label}
                style={{
                  textAlign: 'center',
                  padding: '0.75rem 1.25rem',
                  background: `${s.color}0D`,
                  borderRadius: 10,
                }}
              >
                <p
                  style={{
                    fontSize: '1.5rem',
                    fontWeight: 700,
                    color: s.color,
                    margin: 0,
                  }}
                >
                  {s.value}
                </p>
                <p style={{ fontSize: '0.75rem', color: '#9ca3af', margin: 0 }}>
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
