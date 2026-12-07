'use client';

import React, { useState } from 'react';
import { Check, RefreshCw, Smartphone, X } from 'lucide-react';
import type { WAInstance } from './contacts-types';

export function WhatsAppCheckField({
  phone,
  instances,
}: {
  phone: string;
  instances: WAInstance[];
}) {
  const [selectedInstance, setSelectedInstance] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    exists: boolean;
    name?: string | null;
  } | null>(null);

  if (instances.length === 0) return null;

  const handleCheck = async () => {
    if (!selectedInstance || !phone) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/contacts/check-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, instanceName: selectedInstance }),
      });
      setResult(await res.json());
    } catch {
      setResult({ exists: false });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-group">
      <label className="form-label">Verificar no WhatsApp</label>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <select
          className="input-control"
          value={selectedInstance}
          onChange={(e) => {
            setSelectedInstance(e.target.value);
            setResult(null);
          }}
          style={{ flex: 1 }}
        >
          <option value="">Selecionar instância...</option>
          {instances.map((i) => (
            <option key={i.name} value={i.name}>
              {i.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleCheck}
          disabled={!selectedInstance || loading}
          style={{
            flexShrink: 0,
            fontSize: '0.8rem',
            padding: '0.4rem 0.8rem',
          }}
        >
          {loading ? (
            <RefreshCw
              size={13}
              style={{ animation: 'spin 1s linear infinite' }}
            />
          ) : (
            <Smartphone size={13} />
          )}
          {loading ? 'Verificando...' : 'Verificar'}
        </button>
      </div>
      {result && (
        <div
          style={{
            marginTop: '0.4rem',
            fontSize: '0.8rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            color: result.exists ? '#22c55e' : '#ef4444',
          }}
        >
          {result.exists ? <Check size={13} /> : <X size={13} />}
          {result.exists
            ? `✅ Número ativo no WhatsApp${result.name ? ` (${result.name})` : ''}`
            : '❌ Número não encontrado no WhatsApp'}
        </div>
      )}
    </div>
  );
}
