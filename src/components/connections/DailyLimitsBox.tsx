'use client';

import React, { useState } from 'react';
import { MAX_DAILY, type Instance } from './connections-types';

function DailyLimitInputRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.5rem',
      }}
    >
      <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.45)' }}>
        {label}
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
        value={value}
        onChange={(e) =>
          onChange(Math.max(1, parseInt(e.target.value, 10) || 1))
        }
      />
    </div>
  );
}

export function DailyLimitsBox({
  inst,
  onSaved,
}: {
  inst: Instance;
  onSaved: () => Promise<void>;
}) {
  const defaultCampaignLimit = inst.campaignDailyLimit ?? MAX_DAILY;
  const defaultWarmupLimit = inst.warmupDailyLimit ?? 100;
  const defaultInheritPrevDay = Boolean(inst.inheritPreviousDayLimits);

  const [campaignLimit, setCampaignLimit] = useState<number | undefined>(
    undefined
  );
  const [warmupLimit, setWarmupLimit] = useState<number | undefined>(undefined);
  const [inheritPrevDay, setInheritPrevDay] = useState<boolean | undefined>(
    undefined
  );
  const [saving, setSaving] = useState(false);

  const effectiveCampaignLimit = campaignLimit ?? defaultCampaignLimit;
  const effectiveWarmupLimit = warmupLimit ?? defaultWarmupLimit;
  const effectiveInheritPrevDay = inheritPrevDay ?? defaultInheritPrevDay;

  const handleSaveLimits = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/whatsapp/instances/${inst.name}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignDailyLimit: effectiveCampaignLimit,
          warmupDailyLimit: effectiveWarmupLimit,
          inheritPreviousDayLimits: effectiveInheritPrevDay,
        }),
      });
      if (res.ok) {
        await onSaved();
        setCampaignLimit(undefined);
        setWarmupLimit(undefined);
        setInheritPrevDay(undefined);
        alert(
          `Limites de "${inst.profileName || inst.name}" salvos: ${effectiveCampaignLimit} disparos/dia e ${effectiveWarmupLimit} aquecimento/dia.${effectiveInheritPrevDay ? ' (Início do dia automático pelo enviado ontem ativado)' : ''}`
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

      <DailyLimitInputRow
        label="🚀 Limite de Disparo/dia:"
        value={effectiveCampaignLimit}
        onChange={setCampaignLimit}
      />

      <DailyLimitInputRow
        label="🔥 Limite de Aquecimento/dia:"
        value={effectiveWarmupLimit}
        onChange={setWarmupLimit}
      />

      <label
        style={{
          fontSize: '0.68rem',
          color: 'rgba(255,255,255,0.6)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          marginTop: 2,
          marginBottom: 0,
        }}
        title="Na virada do dia (00:05 BRT), inicia os limites de hoje com a quantidade de disparos e aquecimento enviada ontem (se ontem foi 0, mantém o limite atual). Você continua podendo alterar normalmente durante o dia."
      >
        <input
          type="checkbox"
          checked={effectiveInheritPrevDay}
          onChange={(e) => setInheritPrevDay(e.target.checked)}
        />
        Começar o dia com o enviado ontem
      </label>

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
