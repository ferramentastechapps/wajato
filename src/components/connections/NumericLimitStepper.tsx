'use client';

import React, { useState } from 'react';

const DECREMENT_BUTTONS = [
  { delta: -10, label: '−10' },
  { delta: -5, label: '−5' },
  { delta: -1, label: '−' },
] as const;

const INCREMENT_BUTTONS = [
  { delta: 1, label: '+' },
  { delta: 5, label: '+5' },
  { delta: 10, label: '+10' },
] as const;

interface NumericLimitStepperProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
}

/**
 * Shared mobile-friendly numeric stepper (-10, -5, -, input without spinners, +, +5, +10).
 */
export function NumericLimitStepper({
  label,
  value,
  onChange,
  min = 1,
  max = 2000,
}: NumericLimitStepperProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const clamp = (next: number) => onChange(Math.max(min, Math.min(max, next)));

  const baseButtonStyle: React.CSSProperties = {
    height: '40px',
    padding: 0,
    borderRadius: '10px',
    border: '1px solid var(--border)',
    background: 'var(--bg-input)',
    color: 'var(--text-primary)',
    fontWeight: 700,
    fontSize: '0.78rem',
    cursor: 'pointer',
    touchAction: 'manipulation',
    minWidth: 0,
  };

  const accentButtonStyle: React.CSSProperties = {
    ...baseButtonStyle,
    background: '#2563eb',
    borderColor: '#2563eb',
    color: '#ffffff',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
        {label}
      </span>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(3, minmax(0, 1fr)) minmax(50px, 1.35fr) repeat(3, minmax(0, 1fr))',
          gap: '0.25rem',
          alignItems: 'center',
        }}
      >
        {DECREMENT_BUTTONS.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-label={`Diminuir ${label} em ${Math.abs(item.delta)}`}
            style={baseButtonStyle}
            onClick={() => {
              setDraft(null);
              clamp(value + item.delta);
            }}
          >
            {item.label}
          </button>
        ))}

        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          aria-label={label}
          className="input-control no-spinner"
          style={{
            height: '40px',
            padding: '0.2rem 0.25rem',
            fontSize: '0.92rem',
            fontWeight: 700,
            textAlign: 'center',
            borderRadius: '10px',
            minWidth: 0,
          }}
          value={draft ?? String(value)}
          onFocus={() => setDraft(String(value))}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            if (raw === '') return;
            const parsed = parseInt(raw, 10);
            if (!Number.isNaN(parsed)) clamp(parsed);
          }}
          onBlur={() => setDraft(null)}
        />

        {INCREMENT_BUTTONS.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-label={`Aumentar ${label} em ${item.delta}`}
            style={item.delta >= 5 ? accentButtonStyle : baseButtonStyle}
            onClick={() => {
              setDraft(null);
              clamp(value + item.delta);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
