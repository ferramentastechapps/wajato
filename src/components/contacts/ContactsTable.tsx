'use client';

import React from 'react';
import {
  Bell,
  BellOff,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { ContactsPagination } from './ContactsPagination';
import { ContactAvatar, TagBadge } from './ContactsPrimitives';
import type { Contact } from './contacts-types';

interface ContactsTableProps {
  contacts: Contact[];
  loading: boolean;
  hasFilters: boolean;
  selectedContacts: string[];
  onSelectAll: (checked: boolean) => void;
  onToggleSelect: (id: string) => void;
  onSelectGroupFilter: (groupId: string) => void;
  onToggleOptOut: (contact: Contact) => void;
  onEditContact: (contact: Contact) => void;
  onDeleteContact: (id: string, name?: string | null) => void;
  onOpenAddContact: () => void;
  onOpenImportCSV: () => void;
  page: number;
  limit: number;
  totalContacts: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onLimitChange: (nextLimit: number) => void;
}

export function ContactsTable(props: ContactsTableProps) {
  const { contacts, loading, hasFilters, selectedContacts } = props;

  return (
    <div className="card-glass" style={{ padding: 0, overflow: 'hidden' }}>
      {loading ? (
        <div style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af' }}>
          <div
            style={{
              width: 32,
              height: 32,
              border: '3px solid rgba(59, 130, 246,0.1)',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          <span>Carregando contatos...</span>
        </div>
      ) : contacts.length === 0 ? (
        <div style={{ padding: '5rem', textAlign: 'center', color: '#6b7280' }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.04)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.5rem',
            }}
          >
            <Users size={32} style={{ strokeWidth: 1.5 }} />
          </div>
          <p style={{ fontWeight: 600, fontSize: '1rem', color: '#e5e7eb' }}>
            Nenhum contato encontrado
          </p>
          <p style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>
            {hasFilters
              ? 'Tente ajustar os filtros ou a busca.'
              : 'Comece criando um contato ou importando uma lista.'}
          </p>
          {!hasFilters && (
            <div
              style={{
                display: 'flex',
                gap: '0.75rem',
                justifyContent: 'center',
                marginTop: '1.5rem',
              }}
            >
              <button
                onClick={props.onOpenAddContact}
                className="btn btn-primary"
                style={{ fontSize: '0.875rem' }}
              >
                <Plus size={14} /> Novo Contato
              </button>
              <button
                onClick={props.onOpenImportCSV}
                className="btn btn-secondary"
                style={{ fontSize: '0.875rem' }}
              >
                <Upload size={14} /> Importar CSV
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          className="table-container"
          style={{ border: 'none', borderRadius: 0 }}
        >
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ width: 40, paddingRight: 0 }}>
                  <input
                    type="checkbox"
                    onChange={(e) => props.onSelectAll(e.target.checked)}
                    checked={
                      contacts.length > 0 &&
                      contacts.every((c) => selectedContacts.includes(c.id))
                    }
                    style={{ cursor: 'pointer' }}
                  />
                </th>
                <th>Contato</th>
                <th>Telefone</th>
                <th>Grupo</th>
                <th>Tags</th>
                <th style={{ width: 90, textAlign: 'center' }}>Status</th>
                <th style={{ width: 90, textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => (
                <tr key={contact.id} style={{ transition: 'background 0.15s' }}>
                  <td style={{ paddingRight: 0 }}>
                    <input
                      type="checkbox"
                      checked={selectedContacts.includes(contact.id)}
                      onChange={() => props.onToggleSelect(contact.id)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>
                  <td>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.65rem',
                      }}
                    >
                      <ContactAvatar name={contact.name} size={34} />
                      <p
                        style={{
                          fontWeight: 500,
                          fontSize: '0.875rem',
                          lineHeight: 1.2,
                        }}
                      >
                        {contact.name || (
                          <span
                            style={{
                              color: '#6b7280',
                              fontStyle: 'italic',
                              fontWeight: 400,
                            }}
                          >
                            Sem nome
                          </span>
                        )}
                      </p>
                    </div>
                  </td>
                  <td
                    style={{
                      fontFamily: 'monospace',
                      fontSize: '0.825rem',
                      color: '#9ca3af',
                    }}
                  >
                    {contact.phone}
                  </td>
                  <td>
                    {contact.group ? (
                      <span
                        className="badge badge-info"
                        style={{ cursor: 'pointer' }}
                        onClick={() =>
                          props.onSelectGroupFilter(contact.groupId || '')
                        }
                      >
                        {contact.group.name}
                      </span>
                    ) : (
                      <span style={{ color: '#4b5563', fontSize: '0.8rem' }}>
                        —
                      </span>
                    )}
                  </td>
                  <td>
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.3rem',
                        flexWrap: 'wrap',
                        maxWidth: 200,
                      }}
                    >
                      {contact.tags.slice(0, 3).map((tag, i) => (
                        <TagBadge key={i} tag={tag} />
                      ))}
                      {contact.tags.length > 3 && (
                        <span
                          style={{
                            fontSize: '0.7rem',
                            color: '#6b7280',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          +{contact.tags.length - 3}
                        </span>
                      )}
                      {contact.tags.length === 0 && (
                        <span style={{ color: '#4b5563', fontSize: '0.75rem' }}>
                          —
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button
                      onClick={() => props.onToggleOptOut(contact)}
                      title={
                        contact.optOut
                          ? 'Clique para reativar'
                          : 'Clique para marcar opt-out'
                      }
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        fontSize: '0.7rem',
                        padding: '0.2rem 0.55rem',
                        borderRadius: 999,
                        border: contact.optOut
                          ? '1px solid rgba(239,68,68,0.4)'
                          : '1px solid rgba(34,197,94,0.4)',
                        background: contact.optOut
                          ? 'rgba(239,68,68,0.1)'
                          : 'rgba(34,197,94,0.1)',
                        color: contact.optOut ? '#ef4444' : '#22c55e',
                        cursor: 'pointer',
                        fontWeight: 600,
                        transition: 'all 0.2s',
                      }}
                    >
                      {contact.optOut ? (
                        <BellOff size={11} />
                      ) : (
                        <Bell size={11} />
                      )}
                      {contact.optOut ? 'Opt-Out' : 'Ativo'}
                    </button>
                  </td>
                  <td>
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.25rem',
                        justifyContent: 'center',
                      }}
                    >
                      <button
                        onClick={() => props.onEditContact(contact)}
                        style={{
                          color: '#3b82f6',
                          cursor: 'pointer',
                          padding: '0.3rem',
                          background: 'none',
                          border: 'none',
                          borderRadius: 6,
                        }}
                        title="Editar / Ver detalhes"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() =>
                          props.onDeleteContact(contact.id, contact.name)
                        }
                        style={{
                          color: '#ef4444',
                          cursor: 'pointer',
                          padding: '0.3rem',
                          background: 'none',
                          border: 'none',
                          borderRadius: 6,
                        }}
                        title="Excluir Contato"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ContactsPagination
            page={props.page}
            limit={props.limit}
            totalContacts={props.totalContacts}
            totalPages={props.totalPages}
            loading={loading}
            onPageChange={props.onPageChange}
            onLimitChange={props.onLimitChange}
          />
        </div>
      )}
    </div>
  );
}
