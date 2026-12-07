import React from 'react';
import { Shuffle } from 'lucide-react';
import type { CampaignTemplateOption } from './campaigns-types';

interface CampaignFollowUpSectionProps {
  templateId: string;
  templates: CampaignTemplateOption[];
  followUpEnabled: boolean;
  onFollowUpEnabledChange: (v: boolean) => void;
  followUpTemplateId: string;
  onFollowUpTemplateIdChange: (v: string) => void;
  followUpDelayHours: number;
  onFollowUpDelayHoursChange: (v: number) => void;
}

export function CampaignFollowUpSection({
  templateId,
  templates,
  followUpEnabled,
  onFollowUpEnabledChange,
  followUpTemplateId,
  onFollowUpTemplateIdChange,
  followUpDelayHours,
  onFollowUpDelayHoursChange,
}: CampaignFollowUpSectionProps) {
  return (
    <>
      <div
        style={{
          background: 'rgba(59,130,246,0.04)',
          border: '1px solid rgba(59,130,246,0.2)',
          borderRadius: '10px',
          padding: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.8rem',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            fontSize: '0.82rem',
            fontWeight: 600,
            color: '#93c5fd',
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          <input
            type="checkbox"
            checked={followUpEnabled}
            onChange={(e) => onFollowUpEnabledChange(e.target.checked)}
            style={{ accentColor: '#3b82f6', width: '16px', height: '16px' }}
          />
          <span>
            🔁 Enviar 2º Template se não responder (Follow-up automático)
          </span>
        </label>

        {followUpEnabled && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
              paddingLeft: '1.6rem',
              borderLeft: '2px solid rgba(59,130,246,0.3)',
              marginTop: '0.2rem',
            }}
          >
            <div>
              <label
                style={{
                  fontSize: '0.75rem',
                  color: '#94a3b8',
                  display: 'block',
                  marginBottom: '0.3rem',
                }}
              >
                Template de Follow-up (2ª Mensagem):
              </label>
              <select
                className="input-control"
                value={followUpTemplateId}
                onChange={(e) => onFollowUpTemplateIdChange(e.target.value)}
                style={{ width: '100%', fontSize: '0.8rem' }}
                required={followUpEnabled}
              >
                <option value="">Selecione o segundo template...</option>
                {templates.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    disabled={t.id === templateId}
                  >
                    {t.name}{' '}
                    {t.id === templateId ? '(já escolhido no principal)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                Disparar após:
              </span>
              <input
                type="number"
                min={1}
                max={168}
                value={followUpDelayHours}
                onChange={(e) =>
                  onFollowUpDelayHoursChange(Number(e.target.value) || 24)
                }
                className="input-control"
                style={{
                  width: '70px',
                  padding: '0.3rem 0.5rem',
                  fontSize: '0.8rem',
                  textAlign: 'center',
                }}
              />
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                horas sem resposta
              </span>
            </div>

            <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
              💡 Se o contato responder antes desse prazo, o envio do 2º
              template é cancelado automaticamente.
            </span>
          </div>
        )}
      </div>

      <div
        style={{
          background: 'rgba(52,211,153,0.02)',
          border: '1px solid rgba(52,211,153,0.12)',
          borderRadius: '10px',
          padding: '1rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.82rem',
            fontWeight: 600,
            color: '#60a5fa',
            marginBottom: '0.35rem',
          }}
        >
          <Shuffle size={14} /> Variações de Texto Anti-Ban
        </div>
        <p
          style={{
            fontSize: '0.72rem',
            color: 'rgba(255,255,255,0.4)',
            margin: 0,
            lineHeight: 1.5,
          }}
        >
          As variações do texto são configuradas diretamente no{' '}
          <strong style={{ color: '#60a5fa' }}>Template</strong> selecionado. O
          sistema rotaciona automaticamente entre as versões para cada contato.
        </p>
      </div>
    </>
  );
}
