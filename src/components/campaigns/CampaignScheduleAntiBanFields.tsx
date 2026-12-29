import React from 'react';
import { Shield } from 'lucide-react';
import {
  BATCH_PRESETS,
  DELAY_PRESETS,
  type HourPresetId,
  type WeekendHours,
} from './campaigns-types';
import { CampaignScheduleWindowFields } from './CampaignScheduleWindowFields';

interface CampaignScheduleAntiBanFieldsProps {
  delayMin: number;
  onDelayMinChange: (val: number) => void;
  delayMax: number;
  onDelayMaxChange: (val: number) => void;
  delayPreset: string;
  onDelayPresetChange: (preset: (typeof DELAY_PRESETS)[0]) => void;
  onDelayPresetCustom: () => void;
  risk: number;
  riskColor: string;
  riskLabel: string;
  batchPresetIdx: number;
  onBatchPresetChange: (idx: number) => void;
  hourPreset: HourPresetId;
  onHourPresetSelect: (
    presetId: HourPresetId,
    start: number,
    end: number
  ) => void;
  startHour: number;
  onStartHourChange: (val: number) => void;
  endHour: number;
  onEndHourChange: (val: number) => void;
  allowedDays: number[];
  onAllowedDaysChange: (days: number[]) => void;
  weekendHours: WeekendHours;
  onWeekendHoursChange: (v: WeekendHours) => void;
  isScheduled: boolean;
  onIsScheduledChange: (val: boolean) => void;
  scheduledAt: string;
  onScheduledAtChange: (val: string) => void;
}

export function CampaignScheduleAntiBanFields({
  delayMin,
  onDelayMinChange,
  delayMax,
  onDelayMaxChange,
  delayPreset,
  onDelayPresetChange,
  onDelayPresetCustom,
  risk,
  riskColor,
  riskLabel,
  batchPresetIdx,
  onBatchPresetChange,
  hourPreset,
  onHourPresetSelect,
  startHour,
  onStartHourChange,
  endHour,
  onEndHourChange,
  allowedDays,
  onAllowedDaysChange,
  weekendHours,
  onWeekendHoursChange,
  isScheduled,
  onIsScheduledChange,
  scheduledAt,
  onScheduledAtChange,
}: CampaignScheduleAntiBanFieldsProps) {
  return (
    <>
      <div
        style={{
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid rgba(255,255,255,0.05)',
          borderRadius: '10px',
          padding: '1.2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        <div
          style={{
            fontSize: '0.88rem',
            fontWeight: 700,
            color: '#f1f5f9',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            paddingBottom: '0.5rem',
          }}
        >
          🛡️ Configurações Anti-Ban
        </div>

        <div className="form-group">
          <label
            className="form-label"
            style={{
              fontWeight: 600,
              fontSize: '0.8rem',
              color: '#e2e8f0',
              marginBottom: '0.4rem',
              display: 'block',
            }}
          >
            Intervalo entre Mensagens
          </label>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4,1fr)',
              gap: '0.4rem',
              marginBottom: '0.8rem',
            }}
          >
            {DELAY_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onDelayPresetChange(p)}
                className={`btn ${delayPreset === p.id ? 'btn-primary' : 'btn-secondary'}`}
                style={{
                  padding: '0.45rem 0',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  width: '100%',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '1rem',
            }}
          >
            <div>
              <label
                style={{
                  fontSize: '0.68rem',
                  color: '#94a3b8',
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '0.3rem',
                }}
              >
                <span>Mínimo</span>
                <strong style={{ color: '#e2e8f0' }} translate="no">
                  {delayMin} seg
                </strong>
              </label>
              <input
                type="range"
                min={120}
                max={1200}
                step={10}
                value={delayMin}
                onChange={(e) => {
                  const v = parseInt(e.target.value);
                  onDelayMinChange(v);
                  if (v >= delayMax) onDelayMaxChange(v + 60);
                  onDelayPresetCustom();
                }}
                style={{ width: '100%', accentColor: '#3b82f6' }}
              />
            </div>
            <div>
              <label
                style={{
                  fontSize: '0.68rem',
                  color: '#94a3b8',
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '0.3rem',
                }}
              >
                <span>Máximo</span>
                <strong style={{ color: '#e2e8f0' }} translate="no">
                  {delayMax} seg
                </strong>
              </label>
              <input
                type="range"
                min={120}
                max={1200}
                step={10}
                value={delayMax}
                onChange={(e) => {
                  const v = parseInt(e.target.value);
                  onDelayMaxChange(v);
                  if (v <= delayMin) onDelayMinChange(v - 60);
                  onDelayPresetCustom();
                }}
                style={{ width: '100%', accentColor: '#3b82f6' }}
              />
            </div>
          </div>
          <div
            style={{
              marginTop: '0.8rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              background: 'rgba(0,0,0,0.15)',
              padding: '0.5rem 0.8rem',
              borderRadius: '8px',
            }}
          >
            <Shield size={14} style={{ color: riskColor, flexShrink: 0 }} />
            <div
              style={{
                flex: 1,
                background: 'rgba(255,255,255,0.06)',
                borderRadius: '99px',
                height: '6px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${(risk / 5) * 100}%`,
                  background: riskColor,
                  borderRadius: '99px',
                  transition: 'width 0.3s,background 0.3s',
                }}
              />
            </div>
            <span
              style={{
                fontSize: '0.7rem',
                color: riskColor,
                fontWeight: 700,
                minWidth: '80px',
                textAlign: 'right',
              }}
            >
              Risco: {riskLabel}
            </span>
          </div>
        </div>

        <div
          className="form-group"
          style={{
            borderTop: '1px solid rgba(255,255,255,0.05)',
            paddingTop: '1rem',
          }}
        >
          <label
            className="form-label"
            style={{
              fontWeight: 600,
              fontSize: '0.8rem',
              color: '#e2e8f0',
              marginBottom: '0.4rem',
              display: 'block',
            }}
          >
            Pausa de Segurança entre Lotes
          </label>
          <div
            style={{
              fontSize: '0.68rem',
              color: 'rgba(255,255,255,0.4)',
              marginBottom: '0.6rem',
            }}
          >
            Simula o descanso humano inserindo pausas longas programadas na
            fila.
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2,1fr)',
              gap: '0.4rem',
            }}
          >
            {BATCH_PRESETS.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onBatchPresetChange(i)}
                className={`btn ${batchPresetIdx === i ? 'btn-primary' : 'btn-secondary'}`}
                style={{
                  padding: '0.45rem 0',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  width: '100%',
                  borderColor:
                    batchPresetIdx === i ? '' : 'rgba(167,139,250,0.2)',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <CampaignScheduleWindowFields
        hourPreset={hourPreset}
        onHourPresetSelect={onHourPresetSelect}
        startHour={startHour}
        onStartHourChange={onStartHourChange}
        endHour={endHour}
        onEndHourChange={onEndHourChange}
        allowedDays={allowedDays}
        onAllowedDaysChange={onAllowedDaysChange}
        weekendHours={weekendHours}
        onWeekendHoursChange={onWeekendHoursChange}
        isScheduled={isScheduled}
        onIsScheduledChange={onIsScheduledChange}
        scheduledAt={scheduledAt}
        onScheduledAtChange={onScheduledAtChange}
      />
    </>
  );
}
