'use client';

import React, { useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import type { ContactGroup } from './contacts-types';

type BulkDeleteAction =
  'clear_all' | 'delete_by_group' | 'delete_ungrouped' | 'delete_no_whatsapp';

export function BulkDeleteModal({
  totalContacts,
  groups,
  onClose,
  onDeleted,
}: {
  totalContacts: number;
  groups: ContactGroup[];
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [action, setAction] = useState<BulkDeleteAction>('clear_all');
  const [groupId, setGroupId] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (confirmText !== 'EXCLUIR') {
      setError('Digite EXCLUIR para confirmar.');
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/contacts', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          groupId: action === 'delete_by_group' ? groupId : undefined,
        }),
      });
      if (response.ok) {
        onDeleted();
      } else {
        const data = await response.json();
        setError(data.message || 'Erro ao processar exclusão em massa.');
      }
    } catch {
      setError('Erro ao se conectar ao servidor.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 450 }}>
        <div className="modal-header">
          <h3 className="modal-title" style={{ color: '#ef4444' }}>
            Excluir Contatos em Massa
          </h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  backgroundColor: 'rgba(239,68,68,0.1)',
                  border: '1px solid rgba(239,68,68,0.2)',
                  color: '#ef4444',
                  padding: '0.75rem',
                  borderRadius: 8,
                  marginBottom: '1rem',
                  fontSize: '0.8125rem',
                }}
              >
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}
            <div className="form-group">
              <label className="form-label" style={{ fontWeight: 600 }}>
                O que deseja excluir?
              </label>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                  marginTop: '0.5rem',
                }}
              >
                {(
                  [
                    {
                      value: 'clear_all',
                      label: `Excluir TODOS os contatos (${totalContacts.toLocaleString()})`,
                    },
                    {
                      value: 'delete_by_group',
                      label: 'Excluir contatos de um Grupo específico',
                    },
                    {
                      value: 'delete_ungrouped',
                      label: 'Excluir contatos Avulsos (sem grupo)',
                    },
                    {
                      value: 'delete_no_whatsapp',
                      label: 'Excluir contatos marcados SEM WHATSAPP',
                    },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.value}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      color: 'white',
                    }}
                  >
                    <input
                      type="radio"
                      name="bulkDeleteAction"
                      checked={action === opt.value}
                      onChange={() => setAction(opt.value)}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
            {action === 'delete_by_group' && (
              <div className="form-group" style={{ marginTop: '1rem' }}>
                <label className="form-label">Selecione o Grupo</label>
                <select
                  className="input-control"
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  required
                >
                  <option value="">Selecione...</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g._count?.contacts || 0})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div
              style={{
                marginTop: '1.5rem',
                padding: '0.75rem',
                backgroundColor: 'rgba(239,68,68,0.06)',
                border: '1px solid rgba(239,68,68,0.15)',
                borderRadius: 8,
                fontSize: '0.8rem',
                color: '#9ca3af',
                lineHeight: 1.4,
              }}
            >
              <p
                style={{
                  fontWeight: 600,
                  color: '#ef4444',
                  marginBottom: 4,
                }}
              >
                ⚠️ ATENÇÃO: ESTA AÇÃO É IRREVERSÍVEL!
              </p>
              Todos os dados e histórico de mensagens associados a estes
              contatos serão removidos permanentemente.
            </div>
            <div className="form-group" style={{ marginTop: '1.25rem' }}>
              <label className="form-label">
                Confirme digitando <strong>EXCLUIR</strong> abaixo:
              </label>
              <input
                type="text"
                className="input-control"
                placeholder="EXCLUIR"
                style={{
                  borderColor:
                    confirmText === 'EXCLUIR' ? '#3b82f6' : 'var(--border)',
                }}
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                required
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
              className="btn btn-danger"
              disabled={isSubmitting || confirmText !== 'EXCLUIR'}
            >
              {isSubmitting ? 'Excluindo...' : 'Confirmar Exclusão'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
