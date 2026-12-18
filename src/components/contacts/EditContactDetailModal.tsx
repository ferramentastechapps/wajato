'use client';

import React, { useState } from 'react';
import { Bell, BellOff, Clock, FileText, StickyNote, X } from 'lucide-react';
import { ContactHistoryTab, ContactNotesTab } from './ContactDetailTabs';
import { ContactAvatar, TagsInput, Toggle } from './ContactsPrimitives';
import { WhatsAppCheckField } from './WhatsAppCheckField';
import type {
  Contact,
  ContactGroup,
  ContactLogItem,
  WAInstance,
} from './contacts-types';

export function EditContactDetailModal({
  contact: initialContact,
  groups,
  instances,
  onClose,
  onSaved,
}: {
  contact: Contact;
  groups: ContactGroup[];
  instances: WAInstance[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [contact, setContact] = useState<Contact>(initialContact);
  const [tab, setTab] = useState<'info' | 'history' | 'notes'>('info');
  const [history, setHistory] = useState<ContactLogItem[] | null>(null);
  const [notes, setNotes] = useState(initialContact.notes || '');
  const [savingNotes, setSavingNotes] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadHistory = async () => {
    if (history !== null) return;
    try {
      const res = await fetch(`/api/contacts/${contact.id}/notes`);
      const data = await res.json();
      setHistory(data.contact?.logs || []);
      if (data.contact?.notes !== undefined) {
        setNotes(data.contact.notes || '');
      }
    } catch {
      setHistory([]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.phone) return;
    setIsSubmitting(true);
    try {
      const tagsArray = Array.from(
        new Set(contact.tags.map((t) => t.trim()).filter(Boolean))
      );
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contact.name,
          phone: contact.phone,
          tags: tagsArray,
          groupId: contact.groupId || null,
          preferredInstanceName: contact.preferredInstanceName || null,
          optOut: contact.optOut,
        }),
      });
      if (res.ok) onSaved();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      await fetch(`/api/contacts/${contact.id}/notes`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div
        className="modal-content"
        style={{
          maxWidth: 540,
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div className="modal-header">
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <ContactAvatar name={contact.name} size={38} />
            <div>
              <h3 className="modal-title" style={{ margin: 0 }}>
                {contact.name || 'Sem nome'}
              </h3>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.78rem',
                  color: '#6b7280',
                  fontFamily: 'monospace',
                }}
              >
                {contact.phone}
              </p>
            </div>
          </div>
          <X className="modal-close" onClick={onClose} />
        </div>

        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid var(--border)',
            padding: '0 1.5rem',
            gap: '0.25rem',
          }}
        >
          {(
            [
              {
                key: 'info',
                label: 'Informações',
                icon: <FileText size={13} />,
              },
              { key: 'history', label: 'Histórico', icon: <Clock size={13} /> },
              { key: 'notes', label: 'Notas', icon: <StickyNote size={13} /> },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              onClick={() => {
                setTab(item.key);
                if (item.key === 'history' || item.key === 'notes') {
                  loadHistory();
                }
              }}
              style={{
                padding: '0.6rem 1rem',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.825rem',
                fontWeight: tab === item.key ? 600 : 400,
                color: tab === item.key ? '#3b82f6' : '#6b7280',
                borderBottom:
                  tab === item.key
                    ? '2px solid #3b82f6'
                    : '2px solid transparent',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                transition: 'color 0.2s',
                marginBottom: '-1px',
              }}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>

        {tab === 'info' && (
          <form
            onSubmit={handleSubmit}
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 0,
            }}
          >
            <div className="modal-body" style={{ overflowY: 'auto', flex: 1 }}>
              <div className="form-group">
                <label className="form-label">Nome (Opcional)</label>
                <input
                  type="text"
                  className="input-control"
                  placeholder="Nome do cliente"
                  value={contact.name || ''}
                  onChange={(e) =>
                    setContact({ ...contact, name: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label className="form-label">Telefone (Obrigatório)</label>
                <input
                  type="text"
                  className="input-control"
                  value={contact.phone}
                  onChange={(e) =>
                    setContact({ ...contact, phone: e.target.value })
                  }
                  required
                />
              </div>
              <WhatsAppCheckField phone={contact.phone} instances={instances} />
              <div className="form-group">
                <label className="form-label">Grupo</label>
                <select
                  className="input-control"
                  value={contact.groupId || ''}
                  onChange={(e) =>
                    setContact({ ...contact, groupId: e.target.value || null })
                  }
                >
                  <option value="">Sem grupo</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Chip para Notificações</label>
                <select
                  className="input-control"
                  value={contact.preferredInstanceName || ''}
                  onChange={(e) =>
                    setContact({
                      ...contact,
                      preferredInstanceName: e.target.value || null,
                    })
                  }
                >
                  <option value="">Automático (conversa / oficial)</option>
                  {instances.map((inst) => (
                    <option key={inst.name} value={inst.name}>
                      {inst.name}
                    </option>
                  ))}
                  {contact.preferredInstanceName &&
                    !instances.some(
                      (i) => i.name === contact.preferredInstanceName
                    ) && (
                      <option value={contact.preferredInstanceName}>
                        {contact.preferredInstanceName} (desconectado)
                      </option>
                    )}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Tags</label>
                <TagsInput
                  value={contact.tags}
                  onChange={(tags) => setContact({ ...contact, tags })}
                  placeholder="vip, cliente, novo"
                />
              </div>
              <div className="form-group">
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                >
                  <Toggle
                    checked={contact.optOut}
                    onChange={() =>
                      setContact({ ...contact, optOut: !contact.optOut })
                    }
                  />
                  <span
                    style={{
                      fontSize: '0.875rem',
                      color: contact.optOut ? '#ef4444' : '#9ca3af',
                    }}
                  >
                    {contact.optOut ? (
                      <>
                        <BellOff
                          size={13}
                          style={{ display: 'inline', marginRight: '0.3rem' }}
                        />
                        Opt-Out ativo
                      </>
                    ) : (
                      <>
                        <Bell
                          size={13}
                          style={{ display: 'inline', marginRight: '0.3rem' }}
                        />
                        Ativo
                      </>
                    )}
                  </span>
                </label>
                {contact.optOut && contact.optOutAt && (
                  <p
                    style={{
                      fontSize: '0.75rem',
                      color: '#6b7280',
                      marginTop: '0.3rem',
                      marginLeft: '3.5rem',
                    }}
                  >
                    Opt-out em{' '}
                    {new Date(contact.optOutAt).toLocaleDateString('pt-BR')}
                  </p>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        )}

        {tab === 'history' && <ContactHistoryTab history={history} />}
        {tab === 'notes' && (
          <ContactNotesTab
            notes={notes}
            savingNotes={savingNotes}
            onNotesChange={setNotes}
            onSave={handleSaveNotes}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
}
