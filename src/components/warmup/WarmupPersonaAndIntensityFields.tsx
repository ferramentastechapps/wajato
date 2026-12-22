import React from 'react';
import {
  MessageSquare,
  Briefcase,
  HelpCircle,
  Settings,
  Heart,
  Sparkles,
  Wine,
  Trophy,
  TrendingUp,
  Landmark,
  Flame,
} from 'lucide-react';
import {
  CONTEXT_PRESETS,
  ContextPreset,
  INTENSITY_CONFIG,
  Intensity,
  WARMUP_SECTION_LABEL_STYLE,
} from '@/components/warmup/warmup-presets';

const PRESET_ICONS: Record<ContextPreset, React.ReactNode> = {
  friend: <MessageSquare size={20} />,
  gossip_girls: <Sparkles size={20} />,
  single_girls: <Wine size={20} />,
  bros: <Trophy size={20} />,
  wealth_hustle: <TrendingUp size={20} />,
  politics: <Landmark size={20} />,
  br_trending: <Flame size={20} />,
  sales: <Briefcase size={20} />,
  support: <HelpCircle size={20} />,
  love: <Heart size={20} />,
  custom: <Settings size={20} />,
};

interface WarmupPersonaAndIntensityFieldsProps {
  contextPreset: ContextPreset;
  onContextPresetChange: (preset: ContextPreset) => void;
  customContextInput: string;
  onCustomContextInputChange: (val: string) => void;
  intensity: Intensity;
  onIntensityChange: (val: Intensity) => void;
}

export function WarmupPersonaAndIntensityFields({
  contextPreset,
  onContextPresetChange,
  customContextInput,
  onCustomContextInputChange,
  intensity,
  onIntensityChange,
}: WarmupPersonaAndIntensityFieldsProps) {
  return (
    <>
      <div>
        <label
          style={{ ...WARMUP_SECTION_LABEL_STYLE, marginBottom: '0.6rem' }}
        >
          Contexto de Conversa & Persona IA
        </label>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.6rem',
            marginBottom: '0.75rem',
          }}
        >
          {(
            Object.entries(CONTEXT_PRESETS) as [
              ContextPreset,
              (typeof CONTEXT_PRESETS)[ContextPreset],
            ][]
          ).map(([key, item]) => {
            const isSelected = contextPreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onContextPresetChange(key)}
                style={{
                  gridColumn: key === 'custom' ? '1 / -1' : undefined,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.6rem',
                  padding: '0.75rem',
                  borderRadius: '12px',
                  border: `2px solid ${isSelected ? '#f59e0b' : 'rgba(255,255,255,0.06)'}`,
                  background: isSelected
                    ? 'rgba(245, 158, 11, 0.08)'
                    : 'rgba(255,255,255,0.02)',
                  color: isSelected ? '#fff' : 'rgba(255,255,255,0.65)',
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                <div
                  style={{
                    color: isSelected ? '#f59e0b' : 'rgba(255,255,255,0.4)',
                    marginTop: '2px',
                  }}
                >
                  {PRESET_ICONS[key]}
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: isSelected ? '#f59e0b' : '#fff',
                    }}
                  >
                    {item.label}
                  </span>
                  <span
                    style={{
                      fontSize: '0.65rem',
                      lineHeight: '1.2',
                      opacity: 0.85,
                    }}
                  >
                    {item.description}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {contextPreset === 'custom' ? (
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}
          >
            <textarea
              className="form-input"
              required
              rows={3}
              value={customContextInput}
              onChange={(e) => onCustomContextInputChange(e.target.value)}
              placeholder="Ex: Você é um cliente interessado em alugar um imóvel. Faça perguntas sobre número de quartos, valor do condomínio, se aceita pet, agende uma visita..."
              style={{
                width: '100%',
                padding: '0.75rem',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '10px',
                color: '#fff',
                outline: 'none',
                fontSize: '0.82rem',
                resize: 'vertical',
              }}
            />
            <small
              style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.7rem' }}
            >
              Escreva em detalhes quem a IA deve simular e quais assuntos ela
              deve trazer na conversa.
            </small>
          </div>
        ) : (
          <div
            style={{
              padding: '0.75rem',
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid rgba(255,255,255,0.05)',
              borderRadius: '10px',
              fontSize: '0.75rem',
              color: 'rgba(255,255,255,0.5)',
              lineHeight: '1.4',
            }}
          >
            <strong style={{ color: '#fff', marginRight: 4 }}>
              Prompt Enviado:
            </strong>
            &quot;{CONTEXT_PRESETS[contextPreset].prompt}&quot;
          </div>
        )}
      </div>

      <div>
        <label
          style={{ ...WARMUP_SECTION_LABEL_STYLE, marginBottom: '0.6rem' }}
        >
          Intensidade do Aquecimento
        </label>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {(
            Object.entries(INTENSITY_CONFIG) as [
              Intensity,
              (typeof INTENSITY_CONFIG)[Intensity],
            ][]
          ).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              onClick={() => onIntensityChange(key)}
              style={{
                flex: 1,
                padding: '0.65rem 0.5rem',
                border: `2px solid ${intensity === key ? '#ef4444' : 'rgba(255,255,255,0.06)'}`,
                borderRadius: '10px',
                background:
                  intensity === key
                    ? 'rgba(239, 68, 68, 0.08)'
                    : 'rgba(255,255,255,0.02)',
                color: intensity === key ? '#ef4444' : 'rgba(255,255,255,0.6)',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
              }}
            >
              <span style={{ fontSize: '1.1rem' }}>{cfg.icon}</span>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  color: intensity === key ? '#ef4444' : '#fff',
                }}
              >
                {cfg.label}
              </span>
              <span style={{ fontSize: '0.62rem', opacity: 0.7 }}>
                {cfg.days} dias
              </span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
