'use client';

import React, { useState } from 'react';
import { MAX_DAILY, type Instance } from './connections-types';
import { NumericLimitStepper } from './NumericLimitStepper';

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
        padding: '0.75rem 0.85rem',
        background: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        borderRadius: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
      }}
    >
      <div
        style={{
          fontSize: '0.75rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
        }}
      >
        Limites Diários (Disparo vs Aquecimento)
      </div>

      <NumericLimitStepper
        label="🚀 Limite de Disparo/dia:"
        value={effectiveCampaignLimit}
        onChange={setCampaignLimit}
        min={1}
        max={2000}
      />

      <NumericLimitStepper
        label="🔥 Limite de Aquecimento/dia:"
        value={effectiveWarmupLimit}
        onChange={setWarmupLimit}
        min={1}
        max={2000}
      />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
          paddingTop: '0.2rem',
        }}
      >
        <label
          style={{
            fontSize: '0.72rem',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            margin: 0,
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

        <button
          type="button"
          className="btn btn-primary"
          style={{
            padding: '0.4rem 1rem',
            fontSize: '0.76rem',
            minHeight: '38px',
            marginLeft: 'auto',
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
