'use client';

import React, { useState } from 'react';
import { AlertTriangle, Smartphone, X } from 'lucide-react';
import type { ProxyOption } from './connections-types';

export function NewInstanceModal({
  availableProxies,
  onClose,
  onCreated,
}: {
  availableProxies: ProxyOption[];
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [newInstanceName, setNewInstanceName] = useState('');
  const [proxy, setProxy] = useState('');
  const [selectedProxyId, setSelectedProxyId] = useState('');
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    if (!newInstanceName.trim()) {
      setModalError('O nome é obrigatório.');
      return;
    }
    let finalProxy = proxy.trim();
    const autoAssignProxy = selectedProxyId === 'auto';
    if (autoAssignProxy) {
      const freeCount = availableProxies.filter((p) => !p.inUse).length;
      if (freeCount === 0) {
        setModalError(
          'Nenhum proxy livre disponível. Cadastre novos proxies primeiro.'
        );
        return;
      }
      finalProxy = '';
    } else if (selectedProxyId) {
      const selected = availableProxies.find((p) => p.id === selectedProxyId);
      if (selected) finalProxy = selected.url;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/whatsapp/instances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newInstanceName.trim(),
          proxy: autoAssignProxy ? 'AUTO' : finalProxy || null,
          autoAssignProxy,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        await onCreated();
      } else {
        setModalError(data.error || 'Erro ao criar instância.');
      }
    } catch {
      setModalError('Erro de conexão.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '400px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Smartphone size={18} color="#10b981" />
            <h3 style={{ margin: 0, fontSize: '0.95rem' }}>
              Cadastrar Nova Conexão
            </h3>
          </div>
          <button className="btn-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={handleCreate}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
            marginTop: '1rem',
          }}
        >
          <div
            style={{
              padding: '0.75rem',
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.25)',
              borderRadius: '8px',
              fontSize: '0.75rem',
              color: 'rgba(255,255,255,0.75)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.5rem',
            }}
          >
            <AlertTriangle
              size={16}
              color="#ef4444"
              style={{ flexShrink: 0, marginTop: 1 }}
            />
            <div>
              <strong
                style={{ color: '#ef4444', display: 'block', marginBottom: 4 }}
              >
                ⚠️ Configure proxy ANTES de conectar!
              </strong>
              <span style={{ fontSize: '0.7rem', lineHeight: 1.4 }}>
                Sem proxy dedicado, todos os chips usam o mesmo IP do servidor —
                a Meta detecta e bane em cascata. Proxy protege cada número com
                IP único.
              </span>
            </div>
          </div>

          <div>
            <label
              style={{
                fontSize: '0.8rem',
                color: '#10b981',
                fontWeight: 700,
                display: 'block',
                marginBottom: 6,
              }}
            >
              🌐 Proxy de Conexão (Recomendado)
            </label>

            {availableProxies.length > 0 && (
              <select
                className="form-control"
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  background: 'rgba(16,185,129,0.05)',
                  border: `2px solid ${selectedProxyId ? '#10b981' : 'rgba(239,68,68,0.3)'}`,
                  borderRadius: '6px',
                  color: '#fff',
                  outline: 'none',
                  marginBottom: '0.5rem',
                  fontSize: '0.85rem',
                }}
                value={selectedProxyId}
                onChange={(e) => {
                  setSelectedProxyId(e.target.value);
                  setProxy('');
                }}
              >
                <option
                  value=""
                  style={{ background: '#1a1a1a', color: '#fff' }}
                >
                  Selecione um proxy cadastrado ou digite abaixo
                </option>
                <option
                  value="auto"
                  style={{
                    background: '#1a1a1a',
                    color: '#10b981',
                    fontWeight: 700,
                  }}
                >
                  🎯 Usar próximo proxy livre automaticamente (
                  {availableProxies.filter((p) => !p.inUse).length} disponíveis)
                </option>
                {availableProxies.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    disabled={p.inUse}
                    style={{
                      background: '#1a1a1a',
                      color: p.inUse ? '#666' : '#fff',
                    }}
                  >
                    {p.inUse ? '🔴 ' : '🟢 '}
                    {p.name || p.url.split('@')[1] || p.url.substring(0, 30)}
                    {p.inUse ? ' (em uso)' : ''}
                  </option>
                ))}
              </select>
            )}

            {!selectedProxyId && (
              <>
                {availableProxies.length > 0 && (
                  <div
                    style={{
                      fontSize: '0.7rem',
                      color: 'rgba(255,255,255,0.4)',
                      marginBottom: '0.5rem',
                      textAlign: 'center',
                    }}
                  >
                    ou digite manualmente:
                  </div>
                )}
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ex: http://usuario:senha@ip:porta"
                  value={proxy}
                  onChange={(e) => setProxy(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem',
                    background: 'rgba(16,185,129,0.05)',
                    border: `2px solid ${proxy ? '#10b981' : 'rgba(239,68,68,0.3)'}`,
                    borderRadius: '6px',
                    color: '#fff',
                    outline: 'none',
                  }}
                />
              </>
            )}

            <small
              style={{
                color: 'rgba(255,255,255,0.4)',
                fontSize: '0.68rem',
                marginTop: 4,
                display: 'block',
              }}
            >
              Suporta HTTP, HTTPS ou SOCKS5. Formato: http://user:pass@host:port
            </small>
          </div>

          <div>
            <label
              style={{
                fontSize: '0.8rem',
                color: 'rgba(255,255,255,0.6)',
                marginBottom: 6,
                display: 'block',
              }}
            >
              Nome Identificador da Instância
            </label>
            <input
              type="text"
              className="form-input"
              required
              placeholder="Ex: vendas-1, suporte-sp, carolina"
              value={newInstanceName}
              onChange={(e) =>
                setNewInstanceName(
                  e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '')
                )
              }
            />
            <small
              style={{
                color: 'rgba(255,255,255,0.3)',
                fontSize: '0.68rem',
                marginTop: 2,
                display: 'block',
              }}
            >
              Apenas letras minúsculas, números, hífen e underscore
            </small>
          </div>

          {modalError && (
            <div
              style={{
                color: '#ef4444',
                fontSize: '0.78rem',
                padding: '0.5rem',
                background: 'rgba(239,68,68,0.1)',
                borderRadius: '6px',
              }}
            >
              ⚠️ {modalError}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={submitting}
            >
              {submitting ? 'Cadastrando...' : 'Cadastrar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
