'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Sparkles, Users } from 'lucide-react';
import type { Stage } from './crm-types';

export interface RemarketingPresetInfo {
  id: string;
  label: string;
  description: string;
  defaultMessage: string;
  count: number;
}

export function RemarketingSuccessView({
  targetCount,
  started,
  onClose,
}: {
  targetCount: number;
  started: boolean;
  onClose: () => void;
}) {
  return (
    <div
      style={{
        padding: '1.5rem',
        borderRadius: 12,
        background: 'rgba(16, 185, 129, 0.08)',
        border: '1px solid rgba(16, 185, 129, 0.25)',
        textAlign: 'center',
      }}
    >
      <CheckCircle2
        size={36}
        color="#34d399"
        style={{ margin: '0 auto 0.6rem' }}
      />
      <h4 style={{ margin: '0 0 0.35rem', color: '#34d399' }}>
        Campanha de Remarketing Criada!
      </h4>
      <p style={{ margin: '0 0 1rem', fontSize: '0.86rem', color: '#cbd5e1' }}>
        {targetCount} lead(s) incluídos na fila
        {started
          ? ' e disparo iniciado automaticamente.'
          : ' (salva em rascunho — conecte um chip para iniciar).'}
      </p>
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '0.65rem',
        }}
      >
        <Link href="/campaigns" className="btn btn-primary">
          Acompanhar em Campanhas
        </Link>
        <button type="button" onClick={onClose} className="btn btn-secondary">
          Fechar
        </button>
      </div>
    </div>
  );
}

export function RemarketingAudiencePicker({
  mode,
  presets,
  stages,
  selectedPreset,
  selectedStageId,
  onChangeMode,
  onSelectPreset,
  onSelectStage,
}: {
  mode: 'PRESET' | 'STAGE';
  presets: RemarketingPresetInfo[];
  stages: Stage[];
  selectedPreset: string;
  selectedStageId: string;
  onChangeMode: (next: 'PRESET' | 'STAGE') => void;
  onSelectPreset: (preset: RemarketingPresetInfo) => void;
  onSelectStage: (stageId: string) => void;
}) {
  return (
    <>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button
          type="button"
          onClick={() => onChangeMode('PRESET')}
          className="btn btn-secondary"
          style={{
            flex: 1,
            justifyContent: 'center',
            borderColor:
              mode === 'PRESET' ? '#f97316' : 'rgba(255,255,255,0.08)',
            color: mode === 'PRESET' ? '#fdba74' : '#9ca3af',
          }}
        >
          <Sparkles size={14} /> Públicos Inteligentes
        </button>
        <button
          type="button"
          onClick={() => onChangeMode('STAGE')}
          className="btn btn-secondary"
          style={{
            flex: 1,
            justifyContent: 'center',
            borderColor:
              mode === 'STAGE' ? '#f97316' : 'rgba(255,255,255,0.08)',
            color: mode === 'STAGE' ? '#fdba74' : '#9ca3af',
          }}
        >
          <Users size={14} /> Por Coluna do Kanban
        </button>
      </div>

      {mode === 'PRESET' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '0.6rem',
          }}
        >
          {presets.map((p) => {
            const active = selectedPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPreset(p)}
                style={{
                  textAlign: 'left',
                  padding: '0.75rem',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  background: active
                    ? 'rgba(249, 115, 22, 0.14)'
                    : 'rgba(255,255,255,0.02)',
                  border: active
                    ? '1px solid rgba(249, 115, 22, 0.5)'
                    : '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '0.25rem',
                  }}
                >
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      color: active ? '#fdba74' : 'white',
                    }}
                  >
                    {p.label}
                  </span>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      color: '#fb923c',
                      background: 'rgba(249,115,22,0.16)',
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                    }}
                  >
                    {p.count}
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
                  {p.description}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div>
          <label className="form-label">Coluna do Kanban</label>
          <select
            className="input-control"
            value={selectedStageId}
            onChange={(e) => onSelectStage(e.target.value)}
          >
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.contacts.length} leads)
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}
