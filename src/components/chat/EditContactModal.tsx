'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { CHAT_COLORS } from './chat-styles';
import type { ContactGroupOption } from './chat-types';

interface EditContactModalProps {
  initialPhone: string;
  initialName: string;
  onClose: () => void;
  onSaved: (updatedName: string) => void;
}

export function EditContactModal({
  initialPhone,
  initialName,
  onClose,
  onSaved,
}: EditContactModalProps) {
  const C = CHAT_COLORS;
  const [editingContact, setEditingContact] = useState({
    phone: initialPhone,
    name: initialName,
    tags: '',
    groupId: '',
  });
  const [contactGroups, setContactGroups] = useState<ContactGroupOption[]>([]);
  const [savingContact, setSavingContact] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/contacts/groups');
        if (res.ok) {
          const data = await res.json();
          setContactGroups(data.groups || []);
        }
      } catch (err) {
        console.error('Erro ao buscar grupos de contatos:', err);
      }
    })();

    (async () => {
      try {
        const cleanPhone = initialPhone.replace(/\D/g, '');
        const res = await fetch(`/api/contacts?search=${cleanPhone}`);
        if (res.ok) {
          const data = await res.json();
          const found = data.contacts?.find(
            (c: { phone: string }) => c.phone.replace(/\D/g, '') === cleanPhone
          );
          if (found) {
            setEditingContact({
              phone: found.phone,
              name: found.name || '',
              tags: found.tags ? found.tags.join(', ') : '',
              groupId: found.groupId || '',
            });
          }
        }
      } catch (err) {
        console.error('Erro ao carregar detalhes do contato:', err);
      }
    })();
  }, [initialPhone]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingContact(true);
    try {
      const tagsArray = editingContact.tags
        ? editingContact.tags
            .split(',')
            .map((t) => t.trim())
            .filter((t) => t !== '')
        : [];
      const response = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editingContact.name,
          phone: editingContact.phone,
          tags: tagsArray,
          groupId: editingContact.groupId || null,
        }),
      });
      if (response.ok) {
        onSaved(editingContact.name);
      } else {
        const data = await response.json();
        alert(data.message || 'Erro ao salvar contato.');
      }
    } catch (err) {
      console.error(err);
      alert('Erro de conexão ao salvar contato.');
    } finally {
      setSavingContact(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(11, 20, 26, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1100,
        backdropFilter: 'blur(8px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '420px',
          maxWidth: '92vw',
          maxHeight: '92dvh',
          overflowY: 'auto',
          background: '#1C1E21',
          borderRadius: 16,
          border: '1px solid rgba(255,255,255,0.08)',
          padding: '1.5rem',
          boxShadow: '0 24px 48px rgba(0,0,0,0.5)',
          color: 'white',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.25rem',
          }}
        >
          <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>
            Editar / Salvar no CRM
          </h3>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'rgba(255,255,255,0.45)',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <X size={17} />
          </button>
        </div>

        <form
          onSubmit={handleSave}
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              style={{
                fontSize: '0.78rem',
                color: C.green,
                fontWeight: 700,
                textTransform: 'uppercase',
              }}
            >
              Telefone (Apenas leitura)
            </label>
            <input
              type="text"
              disabled
              value={editingContact.phone}
              style={{
                padding: '0.55rem 0.75rem',
                borderRadius: 8,
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: 'rgba(255,255,255,0.5)',
                fontSize: '0.85rem',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              style={{
                fontSize: '0.78rem',
                color: C.green,
                fontWeight: 700,
                textTransform: 'uppercase',
              }}
            >
              Nome
            </label>
            <input
              type="text"
              required
              placeholder="Nome do contato"
              value={editingContact.name}
              onChange={(e) =>
                setEditingContact({ ...editingContact, name: e.target.value })
              }
              style={{
                padding: '0.55rem 0.75rem',
                borderRadius: 8,
                background: '#26282D',
                border: '1px solid rgba(255,255,255,0.08)',
                color: 'white',
                fontSize: '0.85rem',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              style={{
                fontSize: '0.78rem',
                color: C.green,
                fontWeight: 700,
                textTransform: 'uppercase',
              }}
            >
              Grupo de Contatos
            </label>
            <select
              value={editingContact.groupId}
              onChange={(e) =>
                setEditingContact({
                  ...editingContact,
                  groupId: e.target.value,
                })
              }
              style={{
                padding: '0.55rem 0.75rem',
                borderRadius: 8,
                background: '#26282D',
                border: '1px solid rgba(255,255,255,0.08)',
                color: 'white',
                fontSize: '0.85rem',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="" style={{ background: '#1C1E21' }}>
                Sem grupo (Avulso)
              </option>
              {contactGroups.map((g) => (
                <option
                  key={g.id}
                  value={g.id}
                  style={{ background: '#1C1E21' }}
                >
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              style={{
                fontSize: '0.78rem',
                color: C.green,
                fontWeight: 700,
                textTransform: 'uppercase',
              }}
            >
              Tags (Separadas por vírgula)
            </label>
            <input
              type="text"
              placeholder="ex: vip, interesse, lead"
              value={editingContact.tags}
              onChange={(e) =>
                setEditingContact({ ...editingContact, tags: e.target.value })
              }
              style={{
                padding: '0.55rem 0.75rem',
                borderRadius: 8,
                background: '#26282D',
                border: '1px solid rgba(255,255,255,0.08)',
                color: 'white',
                fontSize: '0.85rem',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                padding: '0.55rem',
                borderRadius: 8,
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.1)',
                color: 'white',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingContact}
              style={{
                flex: 1,
                padding: '0.55rem',
                borderRadius: 8,
                background: C.green,
                border: 'none',
                color: '#101114',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              {savingContact ? (
                <Loader2 size={14} className="animate-spin" />
              ) : null}
              {savingContact ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
