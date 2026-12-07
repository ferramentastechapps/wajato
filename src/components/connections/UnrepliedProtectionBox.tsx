'use client';

import React, { useState } from 'react';
import type { Instance } from './connections-types';

export function UnrepliedProtectionBox({
  inst,
  onSavedProtection,
}: {
  inst: Instance;
  onSavedProtection: () => Promise<void>;
}) {
  const [protEnabled, setProtEnabled] = useState<boolean | undefined>(
    undefined
  );
  const [protLimit, setProtLimit] = useState<number | undefined>(undefined);
  const [savingProtection, setSavingProtection] = useState(false);

  const effectiveEnabled =
    protEnabled !== undefined ? protEnabled : inst.unrepliedBlockEnabled;
  const effectiveLimit =
    protLimit !== undefined ? protLimit : inst.maxUnrepliedLimit;

  const handleSaveProtection = async () => {
    setSavingProtection(true);
    try {
      const res = await fetch(
        `/api/whatsapp/instances/${inst.name}/protection`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            unrepliedBlockEnabled: effectiveEnabled,
            maxUnrepliedLimit: effectiveLimit,
          }),
        }
      );
      if (res.ok) {
        await onSavedProtection();
        alert(
          `Configurações de proteção do chip "${inst.profileName || inst.name}" salvas com sucesso!`
        );
      } else {
        const data = await res.json();
        alert(data.error || 'Erro ao salvar configurações de proteção.');
      }
    } catch {
      alert('Erro de conexão ao salvar.');
    } finally {
      setSavingProtection(false);
    }
  };

  return (
    <div
      style={{
        padding: '0.65rem 0.8rem',
        background: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        borderRadius: '8px',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.4rem',
      }}
    >
      <label
        style={{
          fontSize: '0.72rem',
          color: 'rgba(255,255,255,0.6)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          margin: 0,
        }}
      >
        <input
          type="checkbox"
          checked={effectiveEnabled}
          onChange={(e) => {
            setProtEnabled(e.target.checked);
            if (protLimit === undefined) setProtLimit(inst.maxUnrepliedLimit);
          }}
        />
        Pausar chip se ficar sem respostas
      </label>

      {effectiveEnabled && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginTop: 2,
          }}
        >
          <span
            style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.45)' }}
          >
            Limite de disparos sem resposta:
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <input
              type="number"
              min="1"
              max="1000"
              className="form-input"
              style={{
                width: '50px',
                padding: '0.15rem 0.3rem',
                fontSize: '0.72rem',
                textAlign: 'center',
                height: '24px',
              }}
              value={effectiveLimit}
              onChange={(e) => setProtLimit(parseInt(e.target.value) || 20)}
            />
            <button
              type="button"
              className="btn btn-primary"
              style={{
                padding: '0.15rem 0.4rem',
                fontSize: '0.68rem',
                height: '24px',
                whiteSpace: 'nowrap',
              }}
              onClick={handleSaveProtection}
              disabled={savingProtection}
            >
              {savingProtection ? 'Salvar...' : 'Salvar'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
