'use client';

import React, { useState } from 'react';
import { AlertCircle, Check, ShieldCheck, X } from 'lucide-react';
import { SanitizeOptionsForm } from './SanitizeOptionsForm';
import { SanitizeResultView, type SanitizeResult } from './SanitizeResultView';
import type { ContactGroup, ContactStats, WAInstance } from './contacts-types';

export function SanitizeWhatsAppModal({
  initialScope,
  selectedContacts,
  groups,
  instances,
  stats,
  onClose,
  onCompleted,
}: {
  initialScope: 'all' | 'group' | 'selected';
  selectedContacts: string[];
  groups: ContactGroup[];
  instances: WAInstance[];
  stats: ContactStats | null;
  onClose: () => void;
  onCompleted: () => void;
}) {
  const [instance, setInstance] = useState(instances[0]?.name || '');
  const [scope, setScope] = useState<'all' | 'group' | 'selected'>(
    initialScope
  );
  const [groupId, setGroupId] = useState('');
  const [action, setAction] = useState<
    'tag_and_optout' | 'optout' | 'tag' | 'delete'
  >('tag_and_optout');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SanitizeResult | null>(null);

  const handleSubmit = async () => {
    if (!instance) {
      setError('Selecione uma instância conectada.');
      return;
    }
    if (scope === 'group' && !groupId) {
      setError('Selecione o grupo que deseja validar.');
      return;
    }
    if (scope === 'selected' && selectedContacts.length === 0) {
      setError('Nenhum contato selecionado.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch('/api/contacts/validate-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: instance,
          ids: scope === 'selected' ? selectedContacts : undefined,
          groupId: scope === 'group' ? groupId : undefined,
          validateAll: scope === 'all',
          actionOnInvalid: action,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao validar contatos');
      setResult(data.stats);
      onCompleted();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro na validação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => !loading && onClose()}>
      <div
        className="modal-content"
        style={{ maxWidth: 540 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'rgba(16,185,129,0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={18} color="#10b981" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>
                Higienizador de Base WhatsApp
              </h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#6b7280' }}>
                Valide números e proteja seus disparos de banimento
              </p>
            </div>
          </div>
          <X className="modal-close" onClick={() => !loading && onClose()} />
        </div>

        <div className="modal-body">
          {error && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.75rem 1rem',
                background: 'rgba(239,68,68,0.08)',
                border: '1px solid rgba(239,68,68,0.2)',
                borderRadius: 8,
                marginBottom: '1rem',
                color: '#fca5a5',
                fontSize: '0.85rem',
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              {error}
            </div>
          )}

          {loading ? (
            <div
              style={{
                textAlign: 'center',
                padding: '3rem 0',
                color: '#9ca3af',
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  border: '4px solid rgba(16,185,129,0.15)',
                  borderTopColor: '#10b981',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  margin: '0 auto 1.5rem',
                }}
              />
              <p
                style={{
                  fontWeight: 600,
                  fontSize: '1rem',
                  color: '#e5e7eb',
                  marginBottom: '0.35rem',
                }}
              >
                Consultando a rede do WhatsApp...
              </p>
              <p style={{ fontSize: '0.82rem', color: '#6b7280' }}>
                Verificando números em lotes de 50. Por favor, aguarde.
              </p>
            </div>
          ) : result ? (
            <SanitizeResultView result={result} action={action} />
          ) : (
            <SanitizeOptionsForm
              instance={instance}
              instances={instances}
              scope={scope}
              groupId={groupId}
              groups={groups}
              selectedCount={selectedContacts.length}
              stats={stats}
              action={action}
              onInstanceChange={(v) => {
                setInstance(v);
                setError('');
              }}
              onScopeChange={setScope}
              onGroupIdChange={setGroupId}
              onActionChange={setAction}
            />
          )}
        </div>

        <div className="modal-footer">
          {result ? (
            <button
              className="btn btn-primary"
              onClick={onClose}
              style={{
                width: '100%',
                background: '#10b981',
                borderColor: '#10b981',
              }}
            >
              <Check size={15} /> Concluir e Ver Contatos
            </button>
          ) : (
            <>
              <button
                className="btn btn-secondary"
                onClick={onClose}
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={loading || !instance}
                style={{ background: '#10b981', borderColor: '#10b981' }}
              >
                <ShieldCheck size={15} /> Iniciar Validação
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
