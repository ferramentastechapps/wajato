'use client';

import React from 'react';
import { X } from 'lucide-react';

export function TemplateBodyVariantCard({
  index,
  variant,
  onVariantChange,
  onRemoveVariant,
  onVariantFocus,
}: {
  index: number;
  variant: string;
  onVariantChange: (index: number, val: string) => void;
  onRemoveVariant: (index: number) => void;
  onVariantFocus: (idx: number) => void;
}) {
  return (
    <div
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
  );
}
