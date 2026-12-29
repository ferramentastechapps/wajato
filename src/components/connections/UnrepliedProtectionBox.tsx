'use client';

import React, { useState } from 'react';
import type { Instance } from './connections-types';
import { NumericLimitStepper } from './NumericLimitStepper';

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
        padding: '0.75rem 0.85rem',
        background: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        borderRadius: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
      }}
    >
      <label
        style={{
          fontSize: '0.75rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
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
        <>
          <NumericLimitStepper
            label="⚠️ Limite de disparos sem resposta:"
            value={effectiveLimit}
            onChange={setProtLimit}
            min={1}
            max={1000}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{
                padding: '0.4rem 1rem',
                fontSize: '0.76rem',
                minHeight: '38px',
                whiteSpace: 'nowrap',
                touchAction: 'manipulation',
              }}
              onClick={handleSaveProtection}
              disabled={savingProtection}
            >
              {savingProtection ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
