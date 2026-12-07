'use client';

import React, { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { ContactGroup } from './contacts-types';

export function AddGroupModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({ name: '', description: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/contacts/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) onSaved();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <h3 className="modal-title">Criar Grupo de Contatos</h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Nome do Grupo</label>
              <input
                type="text"
                className="input-control"
                placeholder="Ex: Clientes VIP"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">
                Descrição{' '}
                <span style={{ color: '#6b7280', fontWeight: 400 }}>
                  (opcional)
                </span>
              </label>
              <textarea
                className="input-control"
                rows={2}
                placeholder="Descrição curta para controle interno"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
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
              {isSubmitting ? 'Criando...' : 'Criar Grupo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function EditGroupModal({
  group,
  onClose,
  onSaved,
}: {
  group: ContactGroup;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    name: group.name,
    description: group.description || '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/contacts/groups?id=${group.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) onSaved();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <h3 className="modal-title">Editar Grupo</h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Nome do Grupo</label>
              <input
                type="text"
                className="input-control"
                placeholder="Nome do grupo"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Descrição</label>
              <textarea
                className="input-control"
                rows={2}
                placeholder="Descrição do grupo"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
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
              {isSubmitting ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function MoveGroupModal({
  selectedIds,
  groups,
  onClose,
  onMoved,
}: {
  selectedIds: string[];
  groups: ContactGroup[];
  onClose: () => void;
  onMoved: () => void;
}) {
  const [targetGroupId, setTargetGroupId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (selectedIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/contacts/move-group', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: selectedIds,
          groupId: targetGroupId || null,
        }),
      });
      if (res.ok) onMoved();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <h3 className="modal-title">Mover para Grupo</h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <div className="modal-body">
          <p
            style={{
              fontSize: '0.875rem',
              color: '#9ca3af',
              marginBottom: '1rem',
            }}
          >
            Mover{' '}
            <strong style={{ color: '#e5e7eb' }}>
              {selectedIds.length} contatos
            </strong>{' '}
            selecionados para:
          </p>
          <div className="form-group">
            <label className="form-label">Grupo de destino</label>
            <select
              className="input-control"
              value={targetGroupId}
              onChange={(e) => setTargetGroupId(e.target.value)}
            >
              <option value="">Remover do grupo (sem grupo)</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g._count?.contacts || 0})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="modal-footer">
          <button
            className="btn btn-secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancelar
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              'Movendo...'
            ) : (
              <>
                <ArrowRight size={14} /> Mover Contatos
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
