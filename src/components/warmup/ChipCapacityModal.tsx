'use client';

import React, { useState } from 'react';
import { Check, Sliders, X } from 'lucide-react';

export function ChipCapacityModal({
  instanceName,
  initialBaseLimit,
  onClose,
  onSave,
}: {
  instanceName: string;
  initialBaseLimit: number;
  onClose: () => void;
  onSave: (instanceName: string, capacity: number) => Promise<boolean>;
}) {
  const [capacityInput, setCapacityInput] = useState(initialBaseLimit);
  const [savingCapacity, setSavingCapacity] = useState(false);

  const handleSubmit = async () => {
    setSavingCapacity(true);
    try {
      const ok = await onSave(instanceName, capacityInput);
      if (ok) onClose();
    } finally {
      setSavingCapacity(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0,0,0,0.75)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '1rem',
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: 480,
          width: '100%',
          padding: '1.5rem',
          background: '#131b26',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: '16px',
          boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: '8px',
                background: 'rgba(59,130,246,0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#60a5fa',
              }}
            >
              <Sliders size={18} />
            </div>
            <h3
              style={{
                margin: 0,
                fontSize: '1.05rem',
                fontWeight: 700,
                color: 'white',
              }}
            >
              Capacidade do Chip: {instanceName}
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.4)',
              cursor: 'pointer',
              padding: 4,
            }}
          >
            <X size={18} />
          </button>
        </div>

        <p
          style={{
            fontSize: '0.84rem',
            color: 'rgba(255,255,255,0.6)',
            lineHeight: 1.5,
            margin: '0 0 1.25rem',
          }}
        >
          Defina a capacidade máxima diária do chip. Para simular comportamento
          humano autêntico e evitar detecção pela Meta, o sistema aplica
          automaticamente uma{' '}
          <strong>variação aleatória diária de ±10 mensagens</strong> sobre a
          base configurada.
        </p>

        <div style={{ marginBottom: '1.25rem' }}>
          <label
            style={{
              display: 'block',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'rgba(255,255,255,0.7)',
              marginBottom: '0.5rem',
            }}
          >
            Capacidade Base Diária (mensagens/dia):
          </label>
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <input
              type="number"
              min="20"
              max="1000"
              step="10"
              value={capacityInput}
              onChange={(e) => setCapacityInput(Number(e.target.value))}
              style={{
                flex: 1,
                padding: '0.65rem 0.9rem',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: '8px',
                color: 'white',
                fontSize: '1rem',
                fontWeight: 700,
              }}
            />
            <span
              style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.4)' }}
            >
              msgs/dia
            </span>
          </div>
        </div>

        <div
          style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}
        >
          {[150, 200, 250, 300, 400].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setCapacityInput(val)}
              style={{
                flex: 1,
                padding: '0.4rem 0.2rem',
                fontSize: '0.75rem',
                fontWeight: 600,
                borderRadius: '6px',
                border:
                  capacityInput === val
                    ? '1px solid #3b82f6'
                    : '1px solid rgba(255,255,255,0.1)',
                background:
                  capacityInput === val
                    ? 'rgba(59,130,246,0.2)'
                    : 'rgba(255,255,255,0.03)',
                color:
                  capacityInput === val ? '#60a5fa' : 'rgba(255,255,255,0.7)',
                cursor: 'pointer',
              }}
            >
              {val}
            </button>
          ))}
        </div>

        <div
          style={{
            padding: '0.85rem 1rem',
            background: 'rgba(16,185,129,0.08)',
            border: '1px solid rgba(16,185,129,0.25)',
            borderRadius: '10px',
            marginBottom: '1.5rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '4px',
            }}
          >
            <span
              style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.7)' }}
            >
              Faixa Diária Anti-Robô (Jitter ±10):
            </span>
            <strong style={{ fontSize: '0.9rem', color: '#34d399' }}>
              {Math.max(10, capacityInput - 10)} a {capacityInput + 10} msgs
            </strong>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.4)' }}>
            Todo dia à meia-noite, um teto único dentro dessa faixa é sorteado
            para este chip.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
          }}
        >
          <button
            className="btn btn-secondary"
            onClick={onClose}
            style={{ padding: '0.55rem 1.1rem' }}
          >
            Cancelar
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={savingCapacity}
            style={{
              padding: '0.55rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {savingCapacity ? (
              'Salvando...'
            ) : (
              <>
                <Check size={16} />
                <span>Salvar Capacidade</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
