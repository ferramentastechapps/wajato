import React from 'react';
import { WarmupInstanceOption } from '@/components/warmup/warmup-presets';

interface WarmupPoolStepOneProps {
  name: string;
  onNameChange: (val: string) => void;
  instances: WarmupInstanceOption[];
  selectedInstances: string[];
  onToggleInstance: (instanceName: string) => void;
  error: string;
  onNext: () => void;
}

export function WarmupPoolStepOne({
  name,
  onNameChange,
  instances,
  selectedInstances,
  onToggleInstance,
  error,
  onNext,
}: WarmupPoolStepOneProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div>
        <label
          style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            marginBottom: '0.4rem',
            display: 'block',
          }}
        >
          Nome do Grupo *
        </label>
        <input
          type="text"
          className="form-input"
          required
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Ex: Pool Vendas Principal"
        />
      </div>

      <div>
        <label
          style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            marginBottom: '0.4rem',
            display: 'block',
          }}
        >
          Selecione as Instâncias Participantes * (Mínimo 2)
        </label>
        <div
          style={{
            maxHeight: '200px',
            overflowY: 'auto',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '8px',
            background: 'rgba(0,0,0,0.2)',
            padding: '0.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          {instances.length === 0 ? (
            <div
              style={{
                padding: '1rem',
                textAlign: 'center',
                color: 'rgba(255,255,255,0.4)',
                fontSize: '0.8rem',
              }}
            >
              Nenhuma instância conectada encontrada. Conecte pelo menos 2 chips
              na aba WhatsApp primeiro.
            </div>
          ) : (
            instances.map((inst) => (
              <label
                key={inst.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.4rem',
                  borderRadius: '6px',
                  background: selectedInstances.includes(inst.name)
                    ? 'rgba(59,130,246,0.1)'
                    : 'transparent',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  transition: 'background 0.2s',
                }}
              >
                <input
                  type="checkbox"
                  checked={selectedInstances.includes(inst.name)}
                  onChange={() => onToggleInstance(inst.name)}
                  style={{ cursor: 'pointer' }}
                />
                <div>
                  <strong>{inst.name}</strong>{' '}
                  {inst.phone && (
                    <span
                      style={{
                        color: 'rgba(255,255,255,0.4)',
                        fontSize: '0.75rem',
                      }}
                    >
                      ({inst.phone})
                    </span>
                  )}
                </div>
              </label>
            ))
          )}
        </div>
        <small
          style={{
            color: 'rgba(255,255,255,0.4)',
            display: 'block',
            marginTop: 4,
          }}
        >
          As instâncias sorteadas conversarão entre si de forma circular e
          progressiva.
        </small>
      </div>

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

      <button
        type="button"
        className="btn btn-primary"
        style={{ marginTop: '0.5rem' }}
        onClick={onNext}
      >
        Próximo →
      </button>
    </div>
  );
}
