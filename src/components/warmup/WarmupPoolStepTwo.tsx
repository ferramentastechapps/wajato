import React from 'react';
import { Clock, TrendingUp } from 'lucide-react';
import {
  INTENSITY_CONFIG,
  Intensity,
} from '@/components/warmup/warmup-presets';
import { WarmupPoolContinuousCard } from '@/components/warmup/WarmupPoolContinuousCard';

interface WarmupPoolStepTwoProps {
  intensity: Intensity;
  onIntensityChange: (val: Intensity) => void;
  startHour: number;
  onStartHourChange: (val: number) => void;
  endHour: number;
  onEndHourChange: (val: number) => void;
  continuousMode: boolean;
  onContinuousModeChange: (val: boolean) => void;
  error: string;
  loading: boolean;
  onBack: () => void;
}

export function WarmupPoolStepTwo({
  intensity,
  onIntensityChange,
  startHour,
  onStartHourChange,
  endHour,
  onEndHourChange,
  continuousMode,
  onContinuousModeChange,
  error,
  loading,
  onBack,
}: WarmupPoolStepTwoProps) {
  const selectedConfig = INTENSITY_CONFIG[intensity];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <label
          style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            marginBottom: '0.6rem',
            display: 'block',
          }}
        >
          Intensidade do Aquecimento do Grupo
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
                padding: '0.75rem 0.5rem',
                border: `2px solid ${intensity === key ? '#3b82f6' : 'rgba(255,255,255,0.1)'}`,
                borderRadius: '10px',
                background:
                  intensity === key
                    ? 'rgba(59, 130, 246, 0.15)'
                    : 'rgba(255,255,255,0.03)',
                color: intensity === key ? '#3b82f6' : 'rgba(255,255,255,0.6)',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span style={{ fontSize: '1.2rem' }}>{cfg.icon}</span>
              <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                {cfg.label}
              </span>
              <span style={{ fontSize: '0.65rem', opacity: 0.7 }}>
                {cfg.days} dias
              </span>
            </button>
          ))}
        </div>
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.75rem',
            background: 'rgba(59, 130, 246, 0.08)',
            border: '1px solid rgba(59, 130, 246, 0.2)',
            borderRadius: '8px',
            fontSize: '0.8rem',
            color: 'rgba(255,255,255,0.7)',
          }}
        >
          <strong style={{ color: '#3b82f6' }}>
            {selectedConfig.icon} {selectedConfig.label}:
          </strong>{' '}
          {selectedConfig.description}
        </div>
      </div>

      <div>
        <label
          style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            marginBottom: '0.6rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <Clock size={14} />
          Janela de Horário (BRT)
        </label>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <label
              style={{
                fontSize: '0.75rem',
                color: 'rgba(255,255,255,0.5)',
                marginBottom: 4,
                display: 'block',
              }}
            >
              Das
            </label>
            <select
              className="form-input"
              value={startHour}
              onChange={(e) => onStartHourChange(Number(e.target.value))}
            >
              {Array.from({ length: 24 }, (_, i) => (
                <option key={i} value={i}>
                  {String(i).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>
          <span
            style={{ color: 'rgba(255,255,255,0.4)', paddingTop: '1.5rem' }}
          >
            até
          </span>
          <div style={{ flex: 1 }}>
            <label
              style={{
                fontSize: '0.75rem',
                color: 'rgba(255,255,255,0.5)',
                marginBottom: 4,
                display: 'block',
              }}
            >
              Até
            </label>
            <select
              className="form-input"
              value={endHour}
              onChange={(e) => onEndHourChange(Number(e.target.value))}
            >
              {Array.from({ length: 24 }, (_, i) => (
                <option key={i} value={i}>
                  {String(i).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div
        style={{
          padding: '1rem',
          background: 'rgba(16, 185, 129, 0.08)',
          border: '1px solid rgba(16, 185, 129, 0.2)',
          borderRadius: '10px',
          fontSize: '0.82rem',
        }}
      >
        <div
          style={{
            fontWeight: 700,
            color: '#10b981',
            marginBottom: '0.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <TrendingUp size={14} /> Resumo do Ramp-Up de Grupo
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.4rem',
            color: 'rgba(255,255,255,0.7)',
          }}
        >
          <span>
            📅 Duração:{' '}
            <strong style={{ color: 'white' }}>
              {selectedConfig.days} dias
            </strong>
          </span>
          <span>
            🚀 Início:{' '}
            <strong style={{ color: 'white' }}>
              {selectedConfig.initial} msgs/dia
            </strong>
          </span>
          <span>
            🏆 Máximo:{' '}
            <strong style={{ color: 'white' }}>
              {selectedConfig.max} msgs/dia
            </strong>
          </span>
          <span>
            ⏰ Janela:{' '}
            <strong style={{ color: 'white' }}>
              {startHour}h–{endHour}h
            </strong>
          </span>
        </div>
      </div>

      <WarmupPoolContinuousCard
        days={selectedConfig.days}
        continuousMode={continuousMode}
        onContinuousModeChange={onContinuousModeChange}
      />

      {error && (
        <div
          style={{
            color: '#ef4444',
            fontSize: '0.82rem',
            padding: '0.5rem',
            background: 'rgba(239,68,68,0.1)',
            borderRadius: 6,
          }}
        >
          ⚠️ {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.25rem' }}>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onBack}
          style={{ flex: 1 }}
        >
          ← Voltar
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={loading}
          style={{ flex: 2 }}
        >
          {loading ? 'Criando Pool...' : 'Criar e Iniciar Pool'}
        </button>
      </div>
    </div>
  );
}
