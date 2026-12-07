'use client';

import React from 'react';
import { Clock, Shield, ShieldCheck, Zap } from 'lucide-react';
import { TemplateHookVariants } from './TemplateHookVariants';

export function TemplateHookSection({
  enableHook,
  onToggleEnableHook,
  hookMode,
  onHookModeChange,
  hookDelay,
  onHookDelayChange,
  hookMessage,
  onHookMessageChange,
  hookVariants,
  onAddHookVariant,
  onHookVariantChange,
  onRemoveHookVariant,
  hookTextareaRef,
  onInjectVariable,
}: {
  enableHook: boolean;
  onToggleEnableHook: () => void;
  hookMode: 'ON_REPLY' | 'DELAY';
  onHookModeChange: (mode: 'ON_REPLY' | 'DELAY') => void;
  hookDelay: number;
  onHookDelayChange: (delay: number) => void;
  hookMessage: string;
  onHookMessageChange: (val: string) => void;
  hookVariants: string[];
  onAddHookVariant: () => void;
  onHookVariantChange: (index: number, val: string) => void;
  onRemoveHookVariant: (index: number) => void;
  hookTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onInjectVariable: (variable: string) => void;
}) {
  return (
    <div
      style={{
        border: enableHook
          ? '1px solid rgba(59, 130, 246,0.4)'
          : '1px solid var(--border)',
        background: enableHook
          ? 'rgba(59, 130, 246,0.03)'
          : 'rgba(255,255,255,0.02)',
        borderRadius: '12px',
        padding: '1.25rem',
        transition: 'all 0.3s ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              padding: '0.4rem',
              borderRadius: '8px',
              background: enableHook
                ? 'rgba(59, 130, 246,0.15)'
                : 'rgba(255,255,255,0.05)',
              color: enableHook ? '#3b82f6' : '#9ca3af',
            }}
          >
            {enableHook ? <ShieldCheck size={20} /> : <Shield size={20} />}
          </div>
          <div>
            <h4
              style={{
                fontSize: '0.95rem',
                fontWeight: 600,
                color: enableHook ? '#3b82f6' : '#e5e7eb',
                margin: 0,
              }}
            >
              Mensagem Prévia Anti-Bloqueio (Envio em 2 Etapas)
            </h4>
            <p
              style={{
                fontSize: '0.75rem',
                color: '#9ca3af',
                margin: '0.2rem 0 0 0',
              }}
            >
              Envia uma saudação curta primeiro para a pessoa responder antes do
              template principal.
            </p>
          </div>
        </div>

        <div
          onClick={onToggleEnableHook}
          style={{
            width: '46px',
            height: '24px',
            borderRadius: '999px',
            background: enableHook ? '#3b82f6' : 'rgba(255,255,255,0.1)',
            border: enableHook
              ? '1px solid #3b82f6'
              : '1px solid var(--border)',
            position: 'relative',
            cursor: 'pointer',
            transition: 'all 0.25s',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              background: 'white',
              position: 'absolute',
              top: '2px',
              left: enableHook ? '24px' : '2px',
              transition: 'left 0.25s',
              boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
            }}
          />
        </div>
      </div>

      {enableHook && (
        <div
          style={{
            marginTop: '1.25rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
          }}
        >
          <div>
            <label
              className="form-label"
              style={{
                marginBottom: '0.5rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <Zap size={13} style={{ color: '#eab308' }} />
              Gatilho para Envio do Template Principal:
            </label>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '0.75rem',
              }}
            >
              <div
                onClick={() => onHookModeChange('ON_REPLY')}
                style={{
                  padding: '0.875rem',
                  borderRadius: '8px',
                  border:
                    hookMode === 'ON_REPLY'
                      ? '1.5px solid #3b82f6'
                      : '1px solid var(--border)',
                  background:
                    hookMode === 'ON_REPLY'
                      ? 'rgba(59, 130, 246,0.08)'
                      : 'rgba(255,255,255,0.02)',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    fontWeight: 600,
                    color: hookMode === 'ON_REPLY' ? '#3b82f6' : '#e5e7eb',
                    fontSize: '0.85rem',
                  }}
                >
                  <Zap size={15} />
                  Ao Responder (Recomendado)
                </div>
                <p
                  style={{
                    fontSize: '0.725rem',
                    color: '#9ca3af',
                    margin: '0.35rem 0 0 0',
                    lineHeight: 1.4,
                  }}
                >
                  Dispara a mensagem curta. Quando o contato responde qualquer
                  coisa, o template principal é enviado.
                </p>
              </div>

              <div
                onClick={() => onHookModeChange('DELAY')}
                style={{
                  padding: '0.875rem',
                  borderRadius: '8px',
                  border:
                    hookMode === 'DELAY'
                      ? '1.5px solid #3b82f6'
                      : '1px solid var(--border)',
                  background:
                    hookMode === 'DELAY'
                      ? 'rgba(59,130,246,0.08)'
                      : 'rgba(255,255,255,0.02)',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    fontWeight: 600,
                    color: hookMode === 'DELAY' ? '#3b82f6' : '#e5e7eb',
                    fontSize: '0.85rem',
                  }}
                >
                  <Clock size={15} />
                  Após Intervalo Fixo
                </div>
                <p
                  style={{
                    fontSize: '0.725rem',
                    color: '#9ca3af',
                    margin: '0.35rem 0 0 0',
                    lineHeight: 1.4,
                  }}
                >
                  Envia a mensagem curta e, após X segundos, envia o template
                  principal logo em seguida (2 balões).
                </p>
              </div>
            </div>

            {hookMode === 'DELAY' && (
              <div
                style={{
                  marginTop: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  fontSize: '0.8rem',
                  color: '#9ca3af',
                }}
              >
                <span>Aguardar</span>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={hookDelay}
                  onChange={(e) =>
                    onHookDelayChange(
                      Math.max(5, parseInt(e.target.value, 10) || 15)
                    )
                  }
                  className="input-control"
                  style={{
                    width: '80px',
                    padding: '0.3rem 0.5rem',
                    textAlign: 'center',
                  }}
                />
                <span>segundos antes de enviar o template principal.</span>
              </div>
            )}
          </div>

          <TemplateHookVariants
            hookMessage={hookMessage}
            onHookMessageChange={onHookMessageChange}
            hookVariants={hookVariants}
            onAddHookVariant={onAddHookVariant}
            onHookVariantChange={onHookVariantChange}
            onRemoveHookVariant={onRemoveHookVariant}
            hookTextareaRef={hookTextareaRef}
            onInjectVariable={onInjectVariable}
          />
        </div>
      )}
    </div>
  );
}
