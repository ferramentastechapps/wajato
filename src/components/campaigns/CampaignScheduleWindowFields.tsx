import React from 'react';
import type { HourPresetId, WeekendHours } from './campaigns-types';
import { CampaignAllowedDaysSection } from './CampaignAllowedDaysSection';

interface CampaignScheduleWindowFieldsProps {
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

export function CampaignScheduleWindowFields({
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
}: CampaignScheduleWindowFieldsProps) {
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
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            paddingBottom: '0.5rem',
          }}
        >
          <div
            style={{
              fontSize: '0.88rem',
              fontWeight: 700,
              color: '#f1f5f9',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            ⏰ Janela de Horários e Dias de Envio
          </div>
          <span
            style={{
              fontSize: '0.7rem',
              color: '#22c55e',
              background: 'rgba(34,197,94,0.1)',
              padding: '0.15rem 0.5rem',
              borderRadius: '999px',
              fontWeight: 600,
            }}
          >
            🌙 Pausa Noturna Ativa
          </span>
        </div>

        <div>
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
            Horário Permitido de Disparo
          </label>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4,1fr)',
              gap: '0.35rem',
              marginBottom: '0.75rem',
            }}
          >
            {[
              { id: 'business', label: '💼 08h às 18h', start: 8, end: 18 },
              { id: 'expanded', label: '⚡ 08h às 20h', start: 8, end: 20 },
              { id: 'wide', label: '🌅 07h às 22h', start: 7, end: 22 },
              { id: 'all', label: '🌐 24 Horas', start: 0, end: 23 },
            ].map((hp) => (
              <button
                key={hp.id}
                type="button"
                onClick={() =>
                  onHourPresetSelect(hp.id as HourPresetId, hp.start, hp.end)
                }
                className={`btn ${hourPreset === hp.id ? 'btn-primary' : 'btn-secondary'}`}
                style={{
                  padding: '0.4rem 0',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  width: '100%',
                }}
              >
                {hp.label}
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
                <span>Início dos envios</span>
                <strong style={{ color: '#38bdf8' }}>
                  {String(startHour).padStart(2, '0')}:00
                </strong>
              </label>
              <input
                type="range"
                min={0}
                max={22}
                step={1}
                value={startHour}
                onChange={(e) => onStartHourChange(parseInt(e.target.value))}
                style={{ width: '100%', accentColor: '#38bdf8' }}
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
                <span>Pausa dos envios</span>
                <strong style={{ color: '#38bdf8' }}>
                  {String(endHour).padStart(2, '0')}:00
                </strong>
              </label>
              <input
                type="range"
                min={1}
                max={23}
                step={1}
                value={endHour}
                onChange={(e) => onEndHourChange(parseInt(e.target.value))}
                style={{ width: '100%', accentColor: '#38bdf8' }}
              />
            </div>
          </div>
        </div>

        <CampaignAllowedDaysSection
          allowedDays={allowedDays}
          onAllowedDaysChange={onAllowedDaysChange}
          startHour={startHour}
          endHour={endHour}
        />

        <div
          style={{
            borderTop: '1px solid rgba(255,255,255,0.05)',
            paddingTop: '0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <span
            style={{ fontSize: '0.8rem', fontWeight: 600, color: '#e2e8f0' }}
          >
            🗓️ Horário diferente no fim de semana
          </span>
          {(
            [
              {
                label: 'Sábado',
                start: weekendHours.saturdayStartHour,
                end: weekendHours.saturdayEndHour,
                set: (start: number | null, end: number | null) =>
                  onWeekendHoursChange({
                    ...weekendHours,
                    saturdayStartHour: start,
                    saturdayEndHour: end,
                  }),
              },
              {
                label: 'Domingo',
                start: weekendHours.sundayStartHour,
                end: weekendHours.sundayEndHour,
                set: (start: number | null, end: number | null) =>
                  onWeekendHoursChange({
                    ...weekendHours,
                    sundayStartHour: start,
                    sundayEndHour: end,
                  }),
              },
            ] as const
          ).map((day) => {
            const enabled = day.start != null && day.end != null;
            return (
              <div key={day.label}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: '#f1f5f9',
                    userSelect: 'none',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) =>
                      e.target.checked
                        ? day.set(startHour, endHour)
                        : day.set(null, null)
                    }
                    style={{ accentColor: '#3b82f6' }}
                  />
                  {day.label} com horário próprio
                  {enabled && (
                    <strong style={{ color: '#38bdf8' }}>
                      {String(day.start).padStart(2, '0')}:00 às{' '}
                      {String(day.end).padStart(2, '0')}:00
                    </strong>
                  )}
                </label>
                {enabled && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '1rem',
                      marginTop: '0.5rem',
                    }}
                  >
                    <div>
                      <label
                        style={{
                          fontSize: '0.68rem',
                          color: '#94a3b8',
                          display: 'block',
                          marginBottom: '0.3rem',
                        }}
                      >
                        Início no {day.label.toLowerCase()}
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={22}
                        step={1}
                        value={day.start ?? startHour}
                        onChange={(e) => {
                          const v = parseInt(e.target.value);
                          day.set(
                            v,
                            Math.max(day.end ?? endHour, Math.min(23, v + 1))
                          );
                        }}
                        style={{ width: '100%', accentColor: '#38bdf8' }}
                      />
                    </div>
                    <div>
                      <label
                        style={{
                          fontSize: '0.68rem',
                          color: '#94a3b8',
                          display: 'block',
                          marginBottom: '0.3rem',
                        }}
                      >
                        Pausa no {day.label.toLowerCase()}
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={23}
                        step={1}
                        value={day.end ?? endHour}
                        onChange={(e) => {
                          const v = parseInt(e.target.value);
                          day.set(
                            Math.min(day.start ?? startHour, Math.max(0, v - 1)),
                            v
                          );
                        }}
                        style={{ width: '100%', accentColor: '#38bdf8' }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <span style={{ fontSize: '0.63rem', color: 'rgba(255,255,255,0.3)' }}>
            Desmarcado, sábado e domingo usam o horário normal acima. Lembre
            de marcar Sáb/Dom nos dias de envio.
          </span>
        </div>
      </div>

      <div
        style={{
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid rgba(255,255,255,0.05)',
          borderRadius: '10px',
          padding: '1.2rem',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            cursor: 'pointer',
            fontSize: '0.82rem',
            fontWeight: 700,
            color: '#f1f5f9',
            userSelect: 'none',
          }}
        >
          <input
            type="checkbox"
            checked={isScheduled}
            onChange={(e) => onIsScheduledChange(e.target.checked)}
            style={{ accentColor: '#3b82f6' }}
          />
          📅 Agendar envio para depois
        </label>
        {isScheduled && (
          <div
            style={{
              marginTop: '0.8rem',
              animation: 'wa-fadeUp 0.15s ease',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
            }}
          >
            <input
              type="datetime-local"
              className="input-control"
              value={scheduledAt}
              onChange={(e) => onScheduledAtChange(e.target.value)}
              min={new Date().toISOString().slice(0, 16)}
              style={{ fontSize: '0.78rem', width: '100%' }}
            />
            <span
              style={{ fontSize: '0.63rem', color: 'rgba(255,255,255,0.3)' }}
            >
              A campanha ficará na fila do servidor e começará a rodar sozinha
              na data marcada.
            </span>
          </div>
        )}
      </div>
    </>
  );
}
