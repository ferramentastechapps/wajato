'use client';

import React, { useState } from 'react';
import { Check, ChevronLeft, Copy, Key } from 'lucide-react';

export function PairingCodeResult({
  pairingCode,
  onClearPairingCode,
}: {
  pairingCode: string;
  onClearPairingCode: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copyCode = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
        gap: '0.5rem',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          fontSize: '0.7rem',
          color: 'rgba(255,255,255,0.4)',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
        }}
      >
        <Key size={12} color="#10b981" /> Código de Pareamento WhatsApp
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.5rem 1rem',
          background: 'rgba(16,185,129,0.08)',
          border: '1px solid rgba(16,185,129,0.2)',
          borderRadius: '10px',
          cursor: 'pointer',
        }}
        onClick={() => copyCode(pairingCode)}
        title="Clique para copiar"
      >
        <span
          style={{
            fontSize: '1.4rem',
            fontWeight: 800,
            color: '#10b981',
            letterSpacing: '2px',
            fontFamily: 'monospace',
          }}
        >
          {pairingCode.length === 8 && !pairingCode.includes('-')
            ? `${pairingCode.slice(0, 4)}-${pairingCode.slice(4)}`
            : pairingCode}
        </span>
        {copied ? (
          <Check size={16} color="#10b981" />
        ) : (
          <Copy size={16} color="rgba(255,255,255,0.4)" />
        )}
      </div>

      <div
        style={{
          fontSize: '0.65rem',
          color: 'rgba(255,255,255,0.6)',
          lineHeight: '1.3',
          background: 'rgba(0,0,0,0.15)',
          padding: '0.5rem',
          borderRadius: '6px',
          textAlign: 'left',
          width: '100%',
        }}
      >
        <strong>Como conectar:</strong>
        <br />
        1. Abra o WhatsApp no celular.
        <br />
        2. Vá em <strong>Aparelhos Conectados &gt; Conectar aparelho</strong>.
        <br />
        3. Toque em <strong>
          &quot;Conectar com número de telefone&quot;
        </strong>{' '}
        e digite o código acima.
      </div>

      <div
        style={{
          fontSize: '0.63rem',
          color: '#f59e0b',
          lineHeight: '1.3',
          background: 'rgba(245,158,11,0.08)',
          border: '1px solid rgba(245,158,11,0.2)',
          padding: '0.5rem',
          borderRadius: '6px',
          textAlign: 'left',
          width: '100%',
        }}
      >
        ⚠️ <strong>&quot;Não foi possível associar o dispositivo&quot;?</strong>
        <br />• No celular, vá em <em>Aparelhos conectados</em> e desconecte
        dispositivos antigos.
        <br />• Verifique o 9º dígito: tente sem o 9 (ex: 551682099178) ou com o
        9.
        <br />• Ou alterne para a aba <strong>QR Code</strong> acima — a leitura
        por câmera conecta 100% dos chips sem restrição da Meta.
      </div>

      <button
        type="button"
        style={{
          background: 'none',
          border: 'none',
          color: 'rgba(255,255,255,0.4)',
          fontSize: '0.7rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '2px',
          marginTop: 2,
        }}
        onClick={onClearPairingCode}
      >
        <ChevronLeft size={12} /> Voltar / Alterar número
      </button>
    </div>
  );
}
