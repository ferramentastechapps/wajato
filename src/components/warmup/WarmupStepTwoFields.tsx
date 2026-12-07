import React from 'react';
import { Flame, Zap } from 'lucide-react';
import { ContextPreset, Intensity } from '@/components/warmup/warmup-presets';
import { WarmupPersonaAndIntensityFields } from '@/components/warmup/WarmupPersonaAndIntensityFields';
import { WarmupScheduleAndSummaryFields } from '@/components/warmup/WarmupScheduleAndSummaryFields';

interface WarmupStepTwoFieldsProps {
  contextPreset: ContextPreset;
  onContextPresetChange: (preset: ContextPreset) => void;
  customContextInput: string;
  onCustomContextInputChange: (val: string) => void;
  intensity: Intensity;
  onIntensityChange: (val: Intensity) => void;
  startHour: number;
  onStartHourChange: (val: number) => void;
  endHour: number;
  onEndHourChange: (val: number) => void;
  startDay: number;
  onStartDayChange: (val: number) => void;
  continuousMode: boolean;
  onContinuousModeChange: (val: boolean) => void;
  error: string;
  loading: boolean;
  onBack: () => void;
}

export function WarmupStepTwoFields(props: WarmupStepTwoFieldsProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <WarmupPersonaAndIntensityFields
        contextPreset={props.contextPreset}
        onContextPresetChange={props.onContextPresetChange}
        customContextInput={props.customContextInput}
        onCustomContextInputChange={props.onCustomContextInputChange}
        intensity={props.intensity}
        onIntensityChange={props.onIntensityChange}
      />

      <WarmupScheduleAndSummaryFields
        intensity={props.intensity}
        startHour={props.startHour}
        onStartHourChange={props.onStartHourChange}
        endHour={props.endHour}
        onEndHourChange={props.onEndHourChange}
        startDay={props.startDay}
        onStartDayChange={props.onStartDayChange}
        continuousMode={props.continuousMode}
        onContinuousModeChange={props.onContinuousModeChange}
      />

      {props.error && (
        <div
          style={{
            color: '#ef4444',
            fontSize: '0.82rem',
            padding: '0.65rem 0.85rem',
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: '8px',
          }}
        >
          ⚠️ {props.error}
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.25rem' }}>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={props.onBack}
          style={{
            flex: 1,
            padding: '0.85rem',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '10px',
            color: '#fff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          ← Voltar
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={props.loading}
          style={{
            flex: 2,
            padding: '0.85rem',
            fontWeight: 700,
            background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
            border: 'none',
            borderRadius: '10px',
            color: '#fff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            boxShadow: '0 4px 15px rgba(245, 158, 11, 0.25)',
          }}
        >
          {props.loading ? (
            <>
              <Zap size={15} />
              Iniciando ciclo...
            </>
          ) : (
            <>
              <Flame size={15} />
              Iniciar Aquecimento
            </>
          )}
        </button>
      </div>
    </div>
  );
}
