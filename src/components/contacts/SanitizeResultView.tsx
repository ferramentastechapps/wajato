'use client';

import React from 'react';
import { Check } from 'lucide-react';

export interface SanitizeResult {
  totalChecked: number;
  validCount: number;
  invalidCount: number;
  updatedCount: number;
  deletedCount: number;
}

export function SanitizeResultView({
  result,
  action,
}: {
  result: SanitizeResult;
  action: 'tag_and_optout' | 'optout' | 'tag' | 'delete';
}) {
  return (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: '50%',
            background: 'rgba(16,185,129,0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1rem',
          }}
        >
          <Check size={26} color="#10b981" />
        </div>
        <p
          style={{
            fontWeight: 700,
            fontSize: '1.1rem',
            color: '#e5e7eb',
            margin: 0,
          }}
        >
          Higienização Concluída!
        </p>
        <p
          style={{
            fontSize: '0.82rem',
            color: '#6b7280',
            marginTop: '0.25rem',
          }}
        >
          Sua base foi verificada diretamente na rede do WhatsApp.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '0.75rem',
          marginBottom: '1.25rem',
        }}
      >
        {[
          {
            label: 'Total Verificado',
            val: result.totalChecked,
            color: '#e5e7eb',
            bg: 'rgba(255,255,255,0.03)',
            border: 'var(--border)',
          },
          {
            label: '✅ Com WhatsApp',
            val: result.validCount,
            color: '#10b981',
            bg: 'rgba(16,185,129,0.08)',
            border: 'rgba(16,185,129,0.2)',
          },
          {
            label: '❌ Sem WhatsApp',
            val: result.invalidCount,
            color: '#ef4444',
            bg: 'rgba(239,68,68,0.08)',
            border: 'rgba(239,68,68,0.2)',
          },
        ].map((c) => (
          <div
            key={c.label}
            style={{
              textAlign: 'center',
              padding: '0.85rem 0.5rem',
              background: c.bg,
              borderRadius: 10,
              border: `1px solid ${c.border}`,
            }}
          >
            <p
              style={{
                fontSize: '1.4rem',
                fontWeight: 700,
                margin: 0,
                color: c.color,
              }}
            >
              {c.val}
            </p>
            <p
              style={{
                fontSize: '0.72rem',
                color: c.color === '#e5e7eb' ? '#9ca3af' : c.color,
                margin: '0.2rem 0 0',
              }}
            >
              {c.label}
            </p>
          </div>
        ))}
      </div>

      {result.invalidCount > 0 && (
        <div
          style={{
            padding: '0.85rem 1rem',
            background: 'rgba(234,179,8,0.08)',
            border: '1px solid rgba(234,179,8,0.25)',
            borderRadius: 8,
            fontSize: '0.8rem',
            color: '#fbbf24',
            lineHeight: 1.5,
          }}
        >
          🛡️ <strong>{result.invalidCount} contatos inválidos</strong> foram{' '}
          {action === 'delete'
            ? 'excluídos'
            : 'marcados com Opt-Out e tag sem-whatsapp'}
          . Seus disparos automáticos agora estão protegidos contra envios para
          esses números!
        </div>
      )}
    </div>
  );
}
