'use client';

import React from 'react';
import {
  ArrowRight,
  FolderOpen,
  FolderPlus,
  Pencil,
  Trash2,
  Users,
} from 'lucide-react';
import { hashColor, type ContactGroup } from './contacts-types';

export function ContactGroupsGrid({
  groups,
  onAddGroup,
  onEditGroup,
  onDeleteGroup,
  onViewContacts,
}: {
  groups: ContactGroup[];
  onAddGroup: () => void;
  onEditGroup: (group: ContactGroup) => void;
  onDeleteGroup: (group: ContactGroup) => void;
  onViewContacts: (groupId: string) => void;
}) {
  return (
    <div className="card-glass" style={{ padding: 0, overflow: 'hidden' }}>
      <div
        style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>
            Grupos de Contatos
          </h3>
          <p
            style={{
              fontSize: '0.8rem',
              color: '#6b7280',
              marginTop: '0.2rem',
            }}
          >
            {groups.length} grupos criados
          </p>
        </div>
        <button
          onClick={onAddGroup}
          className="btn btn-primary"
          style={{ fontSize: '0.875rem' }}
        >
          <FolderPlus size={14} /> Novo Grupo
        </button>
      </div>

      {groups.length === 0 ? (
        <div style={{ padding: '4rem', textAlign: 'center', color: '#6b7280' }}>
          <FolderOpen
            size={40}
            style={{ marginBottom: '1rem', strokeWidth: 1.5, opacity: 0.5 }}
          />
          <p style={{ fontWeight: 600 }}>Nenhum grupo criado</p>
          <p style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>
            Crie grupos para organizar seus contatos.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '1px',
            background: 'var(--border)',
          }}
        >
          {groups.map((group) => {
            const color = hashColor(group.name);
            return (
              <div
                key={group.id}
                style={{
                  padding: '1.25rem 1.5rem',
                  background: 'var(--bg-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                  transition: 'background 0.2s',
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = 'var(--bg-secondary)')
                }
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        background: `${color}15`,
                        border: `1.5px solid ${color}30`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color,
                        flexShrink: 0,
                        fontSize: '1rem',
                        fontWeight: 700,
                      }}
                    >
                      {group.name[0]?.toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p
                        style={{
                          fontWeight: 600,
                          fontSize: '0.9rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {group.name}
                      </p>
                      {group.description && (
                        <p
                          style={{
                            fontSize: '0.75rem',
                            color: '#6b7280',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {group.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <div
                    style={{ display: 'flex', gap: '0.25rem', flexShrink: 0 }}
                  >
                    <button
                      onClick={() => onEditGroup(group)}
                      style={{
                        color: '#3b82f6',
                        padding: '0.25rem',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        borderRadius: 6,
                      }}
                      title="Editar grupo"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => onDeleteGroup(group)}
                      style={{
                        color: '#ef4444',
                        padding: '0.25rem',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        borderRadius: 6,
                      }}
                      title="Excluir grupo"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.8rem',
                      color: '#9ca3af',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    <Users size={12} />
                    {(group._count?.contacts || 0).toLocaleString()} contatos
                  </span>
                  <button
                    onClick={() => onViewContacts(group.id)}
                    style={{
                      fontSize: '0.75rem',
                      color,
                      padding: '0.2rem 0.6rem',
                      background: `${color}10`,
                      border: `1px solid ${color}25`,
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                    }}
                  >
                    <ArrowRight size={11} /> Ver contatos
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
