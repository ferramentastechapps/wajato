'use client';

import React, { useState } from 'react';
import { MAX_DAILY, type Instance } from './connections-types';

const STEPPER_DELTAS = [
  { delta: -10, label: '−10', primary: false },
  { delta: -1, label: '−', primary: false },
] as const;

const STEPPER_INCREMENTS = [
  { delta: 1, label: '+', primary: false },
  { delta: 10, label: '+10', primary: true },
  { delta: 20, label: '+20', primary: true },
] as const;

function DailyLimitInputRow({
  label,
  value,
  onChange,
  min = 1,
  max = 2000,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
}) {
  const clamp = (next: number) => onChange(Math.max(min, Math.min(max, next)));

  const baseBtnStyle: React.CSSProperties = {
    minWidth: '40px',
    height: '44px',
    padding: '0 0.5rem',
    borderRadius: '10px',
    border: '1px solid var(--border)',
    background: 'var(--bg-input)',
    color: 'var(--text-primary)',
    fontWeight: 700,
    fontSize: '0.85rem',
    cursor: 'pointer',
    touchAction: 'manipulation',
  };

  const primaryBtnStyle: React.CSSProperties = {
    ...baseBtnStyle,
    background: '#2563eb',
    borderColor: '#2563eb',
    color: '#ffffff',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
        {label}
      </span>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.35rem',
          flexWrap: 'wrap',
        }}
      >
        {STEPPER_DELTAS.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-label={`Diminuir ${label} em ${Math.abs(item.delta)}`}
            style={baseBtnStyle}
            onClick={() => clamp(value + item.delta)}
          >
            {item.label}
          </button>
        ))}
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          aria-label={label}
          className="form-input"
          style={{
            width: '68px',
            height: '44px',
            padding: '0.2rem 0.35rem',
            fontSize: '0.95rem',
            fontWeight: 700,
            textAlign: 'center',
            borderRadius: '10px',
          }}
          value={value}
          onChange={(e) => clamp(parseInt(e.target.value, 10) || min)}
        />
        {STEPPER_INCREMENTS.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-label={`Aumentar ${label} em ${item.delta}`}
            style={item.primary ? primaryBtnStyle : baseBtnStyle}
            onClick={() => clamp(value + item.delta)}
          >
            {item.label}
          </button>
        ))}
      </div>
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
  const defaultInheritPrevDay = inst.inheritPreviousDayLimits ?? true;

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
            padding: '0.45rem 0.9rem',
            fontSize: '0.78rem',
            minHeight: '40px',
            whiteSpace: 'nowrap',
            touchAction: 'manipulation',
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
