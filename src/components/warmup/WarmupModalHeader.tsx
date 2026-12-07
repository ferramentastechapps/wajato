import React from 'react';
import { X, Flame } from 'lucide-react';

interface WarmupModalHeaderProps {
  step: 1 | 2;
  onClose: () => void;
}

export function WarmupModalHeader({ step, onClose }: WarmupModalHeaderProps) {
  return (
    <>
      <div
        className="modal-header"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 15px rgba(245, 158, 11, 0.3)',
            }}
          >
            <Flame size={20} color="white" />
          </div>
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: '1.15rem',
                color: '#fff',
                fontWeight: 800,
              }}
            >
              Configurar Aquecimento
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.45)',
              }}
            >
              Simulação de Comportamento Humano Avançada • Passo {step} de 2
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn-close"
          onClick={onClose}
          style={{
            background: 'rgba(255,255,255,0.05)',
            border: 'none',
            borderRadius: '50%',
            padding: '6px',
            color: 'rgba(255,255,255,0.6)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')
          }
        >
          <X size={20} />
        </button>
      </div>

      <div
        style={{
          height: '4px',
          background: 'rgba(255,255,255,0.06)',
          marginBottom: '1.5rem',
          borderRadius: '4px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${step * 50}%`,
            background: 'linear-gradient(90deg, #f59e0b, #ef4444)',
            borderRadius: '4px',
            transition: 'width 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: '0 0 8px rgba(245, 158, 11, 0.5)',
          }}
        />
      </div>
    </>
  );
}
