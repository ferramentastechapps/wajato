'use client';

import React from 'react';
import { Plus, Shuffle, Trash2, User } from 'lucide-react';

function HookBaseMessageField({
  hookMessage,
  onHookMessageChange,
  hookTextareaRef,
  onInjectVariable,
}: {
  hookMessage: string;
  onHookMessageChange: (val: string) => void;
  hookTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onInjectVariable: (variable: string) => void;
}) {
  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.35rem',
        }}
      >
        <label className="form-label" style={{ margin: 0 }}>
          Mensagem Curta Principal (Saudação Base):
        </label>
        <button
          type="button"
          onClick={() => onInjectVariable('{{nome}}')}
          className="btn btn-secondary"
          style={{
            fontSize: '0.7rem',
            padding: '0.2rem 0.45rem',
            display: 'flex',
            gap: '0.25rem',
          }}
        >
          <User size={11} /> + Nome
        </button>
      </div>

      <textarea
        ref={hookTextareaRef}
        className="input-control"
        rows={2}
        placeholder="Ex: Olá {{nome}}, tudo bem? Posso te passar uma informação rápida?"
        value={hookMessage}
        onChange={(e) => onHookMessageChange(e.target.value)}
        style={{ fontSize: '0.875rem', resize: 'vertical' }}
      />
    </div>
  );
}

export function TemplateHookVariants({
  hookMessage,
  onHookMessageChange,
  hookVariants,
  onAddHookVariant,
  onHookVariantChange,
  onRemoveHookVariant,
  hookTextareaRef,
  onInjectVariable,
}: {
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
    <>
      <HookBaseMessageField
        hookMessage={hookMessage}
        onHookMessageChange={onHookMessageChange}
        hookTextareaRef={hookTextareaRef}
        onInjectVariable={onInjectVariable}
      />

      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.5rem',
          }}
        >
          <div>
            <label
              className="form-label"
              style={{
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <Shuffle size={13} style={{ color: '#a855f7' }} />
              Variações Diferentes de Saudação (Rotação Anti-Spam):
            </label>
            <p
              style={{
                fontSize: '0.725rem',
                color: '#9ca3af',
                margin: '0.15rem 0 0 0',
              }}
            >
              O sistema sorteia uma saudação diferente para cada contato para
              evitar repetições.
            </p>
          </div>

          <button
            type="button"
            onClick={onAddHookVariant}
            className="btn btn-secondary"
            style={{
              fontSize: '0.75rem',
              padding: '0.3rem 0.6rem',
              color: '#a855f7',
              borderColor: 'rgba(168,85,247,0.3)',
            }}
          >
            <Plus size={13} />
            Adicionar Variação
          </button>
        </div>

        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
        >
          {hookVariants.map((variant, index) => (
            <div
              key={index}
              style={{
                display: 'flex',
                gap: '0.5rem',
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  fontSize: '0.75rem',
                  color: '#6b7280',
                  width: '70px',
                  flexShrink: 0,
                }}
              >
                Opção {index + 2}:
              </span>
              <input
                type="text"
                className="input-control"
                placeholder="Ex: Oi {{nome}}, como vai você?"
                value={variant}
                onChange={(e) => onHookVariantChange(index, e.target.value)}
                style={{
                  fontSize: '0.825rem',
                  padding: '0.4rem 0.6rem',
                }}
              />
              <button
                type="button"
                onClick={() => onRemoveHookVariant(index)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ef4444',
                  cursor: 'pointer',
                  padding: '0.25rem',
                }}
                title="Remover variação"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
