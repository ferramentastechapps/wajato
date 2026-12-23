'use client';

import React, { useState } from 'react';
import { MAX_DAILY, type Instance } from './connections-types';

export function DailyLimitsBox({
  inst,
  onSaved,
}: {
  inst: Instance;
  onSaved: () => Promise<void>;
}) {
  const defaultCampaignLimit = inst.campaignDailyLimit ?? MAX_DAILY;
  const defaultWarmupLimit = inst.warmupDailyLimit ?? 100;

  const [campaignLimit, setCampaignLimit] = useState<number | undefined>(
    undefined
  );
  const [warmupLimit, setWarmupLimit] = useState<number | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  const effectiveCampaignLimit = campaignLimit ?? defaultCampaignLimit;
  const effectiveWarmupLimit = warmupLimit ?? defaultWarmupLimit;

  const handleSaveLimits = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/whatsapp/instances/${inst.name}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignDailyLimit: effectiveCampaignLimit,
          warmupDailyLimit: effectiveWarmupLimit,
        }),
      });
      if (res.ok) {
        await onSaved();
        setCampaignLimit(undefined);
        setWarmupLimit(undefined);
        alert(
          `Limites de "${inst.profileName || inst.name}" salvos: ${effectiveCampaignLimit} disparos/dia e ${effectiveWarmupLimit} aquecimento/dia.`
        );
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Erro ao salvar limites diários.');
      }
    } catch {
      alert('Erro de conexão ao salvar limites.');
    } finally {
      setSaving(false);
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
        gap: '0.45rem',
      }}
    >
      <div
        style={{
          fontSize: '0.72rem',
          fontWeight: 600,
          color: 'rgba(255,255,255,0.65)',
        }}
      >
        Limites Diários (Disparo vs Aquecimento)
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
        }}
      >
        <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.45)' }}>
          🚀 Limite de Disparo/dia:
        </span>
        <input
          type="number"
          min="1"
          max="2000"
          className="form-input"
          style={{
            width: '64px',
            padding: '0.15rem 0.3rem',
            fontSize: '0.72rem',
            textAlign: 'center',
            height: '24px',
          }}
          value={effectiveCampaignLimit}
          onChange={(e) =>
            setCampaignLimit(Math.max(1, parseInt(e.target.value, 10) || 1))
          }
        />
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
        }}
      >
        <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.45)' }}>
          🔥 Limite de Aquecimento/dia:
        </span>
        <input
          type="number"
          min="1"
          max="2000"
          className="form-input"
          style={{
            width: '64px',
            padding: '0.15rem 0.3rem',
            fontSize: '0.72rem',
            textAlign: 'center',
            height: '24px',
          }}
          value={effectiveWarmupLimit}
          onChange={(e) =>
            setWarmupLimit(Math.max(1, parseInt(e.target.value, 10) || 1))
          }
        />
      </div>

      <div
        style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}
      >
        <button
          type="button"
          className="btn btn-primary"
          style={{
            padding: '0.18rem 0.65rem',
            fontSize: '0.68rem',
            height: '24px',
            whiteSpace: 'nowrap',
          }}
          onClick={handleSaveLimits}
          disabled={saving}
        >
          {saving ? 'Salvando...' : 'Salvar Limites'}
        </button>
      </div>
    </div>
  );
}
