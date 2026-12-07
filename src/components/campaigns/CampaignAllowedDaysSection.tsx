import React from 'react';

interface CampaignAllowedDaysSectionProps {
  allowedDays: number[];
  onAllowedDaysChange: (days: number[]) => void;
  startHour: number;
  endHour: number;
}

export function CampaignAllowedDaysSection({
  allowedDays,
  onAllowedDaysChange,
  startHour,
  endHour,
}: CampaignAllowedDaysSectionProps) {
  return (
    <div
      style={{
        borderTop: '1px solid rgba(255,255,255,0.05)',
        paddingTop: '0.8rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.4rem',
        }}
      >
        <label
          className="form-label"
          style={{
            fontWeight: 600,
            fontSize: '0.8rem',
            color: '#e2e8f0',
            margin: 0,
          }}
        >
          Dias da Semana Permitidos
        </label>
        <div style={{ display: 'flex', gap: '0.3rem' }}>
          <button
            type="button"
            onClick={() => onAllowedDaysChange([1, 2, 3, 4, 5])}
            className="btn btn-secondary"
            style={{ fontSize: '0.65rem', padding: '0.2rem 0.45rem' }}
          >
            Seg-Sex
          </button>
          <button
            type="button"
            onClick={() => onAllowedDaysChange([1, 2, 3, 4, 5, 6])}
            className="btn btn-secondary"
            style={{ fontSize: '0.65rem', padding: '0.2rem 0.45rem' }}
          >
            Seg-Sáb
          </button>
          <button
            type="button"
            onClick={() => onAllowedDaysChange([0, 1, 2, 3, 4, 5, 6])}
            className="btn btn-secondary"
            style={{ fontSize: '0.65rem', padding: '0.2rem 0.45rem' }}
          >
            Todos
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: '0.3rem',
        }}
      >
        {[
          { day: 1, label: 'Seg' },
          { day: 2, label: 'Ter' },
          { day: 3, label: 'Qua' },
          { day: 4, label: 'Qui' },
          { day: 5, label: 'Sex' },
          { day: 6, label: 'Sáb' },
          { day: 0, label: 'Dom' },
        ].map((d) => {
          const active = allowedDays.includes(d.day);
          return (
            <button
              key={d.day}
              type="button"
              onClick={() => {
                onAllowedDaysChange(
                  allowedDays.includes(d.day)
                    ? allowedDays.length > 1
                      ? allowedDays.filter((x) => x !== d.day)
                      : allowedDays
                    : [...allowedDays, d.day]
                );
              }}
              style={{
                padding: '0.45rem 0',
                fontSize: '0.72rem',
                fontWeight: active ? 700 : 500,
                borderRadius: '6px',
                border: active
                  ? '1px solid #3b82f6'
                  : '1px solid rgba(255,255,255,0.08)',
                background: active
                  ? 'rgba(59, 130, 246,0.15)'
                  : 'rgba(255,255,255,0.02)',
                color: active ? '#3b82f6' : '#9ca3af',
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              {d.label}
            </button>
          );
        })}
      </div>

      <p
        style={{
          fontSize: '0.68rem',
          color: '#9ca3af',
          margin: '0.6rem 0 0 0',
          lineHeight: 1.4,
        }}
      >
        🌙 <strong>Anti-Incômodo:</strong> Se a campanha estiver rodando e
        passar das {String(endHour).padStart(2, '0')}:00 (ou em dia desmarcado),
        os disparos pausam sozinhos e retornam no próximo dia permitido às{' '}
        {String(startHour).padStart(2, '0')}:00.
      </p>
    </div>
  );
}
