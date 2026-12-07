'use client';

import React from 'react';
import { Link as LinkIcon, Plus, Shuffle, User, X } from 'lucide-react';

export function TemplateBodyVariantsSection({
  body,
  onBodyChange,
  bodyVariants,
  onAddVariant,
  onVariantChange,
  onRemoveVariant,
  onVariantFocus,
  enableHook,
  isSubmitting,
  textareaRef,
  onInjectVariable,
}: {
  body: string;
  onBodyChange: (val: string) => void;
  bodyVariants: string[];
  onAddVariant: () => void;
  onVariantChange: (index: number, val: string) => void;
  onRemoveVariant: (index: number) => void;
  onVariantFocus: (idx: number) => void;
  enableHook: boolean;
  isSubmitting: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onInjectVariable: (variable: string) => void;
}) {
  return (
    <>
      <div className="form-group">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.25rem',
          }}
        >
          <div>
            <label className="form-label" style={{ margin: 0 }}>
              Texto do Template Principal (Mensagem Completa)
            </label>
            <p
              style={{
                fontSize: '0.725rem',
                color: '#9ca3af',
                margin: '0.1rem 0 0 0',
              }}
            >
              Entregue {enableHook ? 'após a saudação' : 'diretamente'}. Suporta
              Spintax e variáveis.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.375rem' }}>
            <button
              type="button"
              onClick={() => onInjectVariable('{{nome}}')}
              className="btn btn-secondary"
              style={{
                fontSize: '0.75rem',
                padding: '0.25rem 0.5rem',
                display: 'flex',
                gap: '0.25rem',
              }}
              title="Inserir Nome do Contato"
            >
              <User size={12} />
              Nome
            </button>
            <button
              type="button"
              onClick={() => onInjectVariable('{{link}}')}
              className="btn btn-secondary"
              style={{
                fontSize: '0.75rem',
                padding: '0.25rem 0.5rem',
                display: 'flex',
                gap: '0.25rem',
              }}
              title="Inserir Link do Grupo"
            >
              <LinkIcon size={12} />
              Link Grupo
            </button>
          </div>
        </div>

        <textarea
          ref={textareaRef}
          className="input-control"
          rows={8}
          placeholder="Escreva sua mensagem aqui..."
          value={body}
          onChange={(e) => onBodyChange(e.target.value)}
          required
          disabled={isSubmitting}
          style={{
            resize: 'vertical',
            lineHeight: '1.4',
            fontFamily: 'inherit',
          }}
        />
      </div>

      <div
        style={{
          border: '1px solid rgba(52,211,153,0.2)',
          background: 'rgba(52,211,153,0.02)',
          borderRadius: '12px',
          padding: '1.25rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: bodyVariants.length > 0 ? '1rem' : '0',
            gap: '1rem',
          }}
        >
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <div
              style={{
                padding: '0.4rem',
                borderRadius: '8px',
                background: 'rgba(52,211,153,0.12)',
                color: '#34d399',
              }}
            >
              <Shuffle size={18} />
            </div>
            <div>
              <h4
                style={{
                  fontSize: '0.92rem',
                  fontWeight: 600,
                  color: '#34d399',
                  margin: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                Variações do Texto Principal
                {bodyVariants.length > 0 && (
                  <span
                    style={{
                      background: 'rgba(52,211,153,0.15)',
                      color: '#34d399',
                      borderRadius: '99px',
                      fontSize: '0.65rem',
                      padding: '0.1rem 0.4rem',
                      fontWeight: 700,
                    }}
                  >
                    {bodyVariants.length + 1} versões
                  </span>
                )}
              </h4>
              <p
                style={{
                  fontSize: '0.72rem',
                  color: '#9ca3af',
                  margin: '0.15rem 0 0 0',
                }}
              >
                O sistema sorteia uma versão diferente para cada contato —
                parece mais humano e evita ban.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAddVariant}
            className="btn btn-secondary"
            style={{
              fontSize: '0.75rem',
              padding: '0.3rem 0.7rem',
              color: '#34d399',
              borderColor: 'rgba(52,211,153,0.3)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
              flexShrink: 0,
            }}
          >
            <Plus size={13} />+ Adicionar Variação
          </button>
        </div>

        {bodyVariants.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '1rem',
              color: 'rgba(255,255,255,0.25)',
              fontSize: '0.75rem',
              border: '1px dashed rgba(52,211,153,0.15)',
              borderRadius: '8px',
            }}
          >
            Nenhuma variação extra. Usando apenas o texto principal acima.
            <br />
            <span
              style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.15)' }}
            >
              Dica: Spintax {'{'}opcao1|opcao2{'}'} também funciona dentro do
              texto!
            </span>
          </div>
        ) : (
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
          >
            {bodyVariants.map((variant, index) => (
              <div
                key={index}
                style={{
                  background: 'rgba(0,0,0,0.15)',
                  border: '1px solid rgba(52,211,153,0.08)',
                  borderRadius: '10px',
                  padding: '0.9rem',
                  animation: 'fadeBodyVariant 0.2s ease',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '0.5rem',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.72rem',
                      color: '#34d399',
                      fontWeight: 700,
                      background: 'rgba(52,211,153,0.1)',
                      padding: '0.1rem 0.4rem',
                      borderRadius: '4px',
                    }}
                  >
                    Versão {index + 2}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveVariant(index)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#ef4444',
                      cursor: 'pointer',
                      padding: '0.2rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                      fontSize: '0.7rem',
                      opacity: 0.8,
                    }}
                  >
                    <X size={13} /> Remover
                  </button>
                </div>
                <textarea
                  className="input-control"
                  rows={6}
                  placeholder={`Versão alternativa ${index + 2} do texto...\n\nUse {{nome}}, {{link}} e Spintax {op1|op2} para personalizar.`}
                  value={variant}
                  onChange={(e) => {
                    onVariantChange(index, e.target.value);
                    onVariantFocus(index + 1);
                  }}
                  onFocus={() => onVariantFocus(index + 1)}
                  style={{
                    fontSize: '0.82rem',
                    resize: 'vertical',
                    width: '100%',
                    background: 'rgba(0,0,0,0.2)',
                    lineHeight: '1.4',
                    fontFamily: 'inherit',
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
