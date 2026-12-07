import React from 'react';
import { Clock, TrendingUp } from 'lucide-react';
import {
  INTENSITY_CONFIG,
  Intensity,
  WARMUP_SECTION_LABEL_STYLE,
} from '@/components/warmup/warmup-presets';
import { WarmupContinuousModeCard } from '@/components/warmup/WarmupContinuousModeCard';

interface WarmupScheduleAndSummaryFieldsProps {
  intensity: Intensity;
  startHour: number;
  onStartHourChange: (val: number) => void;
  endHour: number;
  onEndHourChange: (val: number) => void;
  startDay: number;
  onStartDayChange: (val: number) => void;
  continuousMode: boolean;
  onContinuousModeChange: (val: boolean) => void;
}

const SELECT_STYLE = {
  width: '100%',
  padding: '0.65rem',
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: '10px',
  color: '#fff',
  outline: 'none',
};

const OPTION_BG = { background: '#101114' };

export function WarmupScheduleAndSummaryFields({
  intensity,
  startHour,
  onStartHourChange,
  endHour,
  onEndHourChange,
  startDay,
  onStartDayChange,
  continuousMode,
  onContinuousModeChange,
}: WarmupScheduleAndSummaryFieldsProps) {
  const selectedConfig = INTENSITY_CONFIG[intensity];

  return (
    <>
      <div>
        <label
          style={{
            ...WARMUP_SECTION_LABEL_STYLE,
            marginBottom: '0.6rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <Clock size={14} /> Janela Ativa (Horário Comercial)
        </label>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <select
              className="form-input"
              value={startHour}
              onChange={(e) => onStartHourChange(Number(e.target.value))}
              style={SELECT_STYLE}
            >
              {Array.from({ length: 24 }, (_, i) => (
                <option key={i} value={i} style={OPTION_BG}>
                  Das {String(i).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}>
            até as
          </span>
          <div style={{ flex: 1 }}>
            <select
              className="form-input"
              value={endHour}
              onChange={(e) => onEndHourChange(Number(e.target.value))}
              style={SELECT_STYLE}
            >
              {Array.from({ length: 24 }, (_, i) => (
                <option key={i} value={i} style={OPTION_BG}>
                  {String(i).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div>
        <label
          style={{
            ...WARMUP_SECTION_LABEL_STYLE,
            marginBottom: '0.6rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <TrendingUp size={14} /> Dia Inicial do Aquecimento
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <select
            className="form-input"
            value={startDay}
            onChange={(e) => onStartDayChange(Number(e.target.value))}
            style={{ ...SELECT_STYLE, width: undefined, flex: 1 }}
          >
            {Array.from({ length: selectedConfig.days }, (_, i) => i + 1).map(
              (d) => (
                <option key={d} value={d} style={OPTION_BG}>
                  Dia {d}
                  {d === 1 ? ' (padrão)' : ''}
                </option>
              )
            )}
          </select>
          {startDay > 1 && (
            <div
              style={{
                fontSize: '0.72rem',
                color: '#f59e0b',
                background: 'rgba(245,158,11,0.08)',
                border: '1px solid rgba(245,158,11,0.2)',
                borderRadius: '8px',
                padding: '0.45rem 0.75rem',
                whiteSpace: 'nowrap',
              }}
            >
              ⚠️ Iniciará já no dia {startDay}
            </div>
          )}
        </div>
        <small
          style={{
            color: 'rgba(255,255,255,0.35)',
            fontSize: '0.7rem',
            marginTop: '0.3rem',
            display: 'block',
          }}
        >
          Use isto se a conversa deveria ter começado antes. O ramp-up será
          calculado a partir do dia escolhido.
        </small>
      </div>

      <div
        style={{
          padding: '0.85rem 1rem',
          background: 'rgba(16, 185, 129, 0.04)',
          border: '1px solid rgba(16, 185, 129, 0.12)',
          borderRadius: '12px',
          fontSize: '0.78rem',
        }}
      >
        <div
          style={{
            fontWeight: 700,
            color: '#10b981',
            marginBottom: '0.4rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <TrendingUp size={14} /> Resumo do Ramp-Up Progressivo
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.3rem',
            color: 'rgba(255,255,255,0.6)',
          }}
        >
          <span>
            📅 Duração:{' '}
            <strong style={{ color: '#fff' }}>
              {selectedConfig.days} dias
            </strong>
          </span>
          <span>
            🚀 Início:{' '}
            <strong style={{ color: '#fff' }}>
              {selectedConfig.initial} msgs/dia
            </strong>
          </span>
          <span>
            🏆 Máximo:{' '}
            <strong style={{ color: '#fff' }}>
              {selectedConfig.max} msgs/dia
            </strong>
          </span>
          <span>
            ⏰ Janela:{' '}
            <strong style={{ color: '#fff' }}>
              {startHour}h–{endHour}h (BRT)
            </strong>
          </span>
          {startDay > 1 && (
            <span style={{ color: '#f59e0b' }}>
              📌 Dia inicial:{' '}
              <strong style={{ color: '#f59e0b' }}>Dia {startDay}</strong>
            </span>
          )}
        </div>
      </div>

      <WarmupContinuousModeCard
        days={selectedConfig.days}
        maxMsgsPerDay={selectedConfig.max}
        continuousMode={continuousMode}
        onContinuousModeChange={onContinuousModeChange}
      />
    </>
  );
}
