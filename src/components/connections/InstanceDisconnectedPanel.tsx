'use client';

import React from 'react';
import { QrCode } from 'lucide-react';
import type { Instance } from './connections-types';
import { PairingCodeResult } from './PairingCodeResult';

export function InstanceDisconnectedPanel({
  inst,
  currentTab,
  onTabChange,
  pairingCode,
  isActLoading,
  isPairLoading,
  pairError,
  pairingPhone,
  onPairingPhoneChange,
  onGeneratePairingCode,
  onClearPairingCode,
}: {
  inst: Instance;
  currentTab: 'qr' | 'code';
  onTabChange: (tab: 'qr' | 'code') => void;
  pairingCode?: string;
  isActLoading: boolean;
  isPairLoading: boolean;
  pairError?: string;
  pairingPhone: string;
  onPairingPhoneChange: (phone: string) => void;
  onGeneratePairingCode: () => void;
  onClearPairingCode: () => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {!pairingCode && (
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
            marginBottom: '0.75rem',
            fontSize: '0.75rem',
          }}
        >
          {(
            [
              { id: 'qr', label: 'QR Code' },
              { id: 'code', label: 'Código de Celular' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              style={{
                flex: 1,
                background: 'none',
                border: 'none',
                borderBottom:
                  currentTab === t.id ? '2px solid #10b981' : 'none',
                color:
                  currentTab === t.id ? '#10b981' : 'rgba(255,255,255,0.4)',
                padding: '0.4rem',
                cursor: 'pointer',
                fontWeight: 700,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {currentTab === 'qr' && !pairingCode && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 1,
          }}
        >
          {inst.qrCode ? (
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  backgroundColor: 'white',
                  padding: '0.5rem',
                  borderRadius: '8px',
                  display: 'inline-block',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                  marginBottom: '0.4rem',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={inst.qrCode}
                  alt="Scan me"
                  style={{ width: '120px', height: '120px', display: 'block' }}
                />
              </div>
              <div
                style={{
                  fontSize: '0.68rem',
                  color: '#10b981',
                  fontWeight: 600,
                }}
              >
                QR Code Ativo! Escaneie no WhatsApp.
              </div>
            </div>
          ) : isActLoading ? (
            <div style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  border: '3px solid rgba(255,255,255,0.1)',
                  borderTopColor: '#10b981',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  margin: '0 auto 0.6rem',
                }}
              />
              <div
                style={{
                  fontSize: '0.75rem',
                  color: '#10b981',
                  fontWeight: 600,
                }}
              >
                Gerando QR Code...
              </div>
              <div
                style={{
                  fontSize: '0.65rem',
                  color: 'rgba(255,255,255,0.4)',
                  marginTop: '2px',
                }}
              >
                Aguarde um instante
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px dashed rgba(255,255,255,0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 0.6rem',
                  color: 'rgba(255,255,255,0.35)',
                }}
              >
                <QrCode size={24} />
              </div>
              <div
                style={{
                  fontSize: '0.72rem',
                  color: 'rgba(255,255,255,0.6)',
                  fontWeight: 600,
                }}
              >
                QR Code não gerado
              </div>
              <div
                style={{
                  fontSize: '0.68rem',
                  color: 'rgba(255,255,255,0.4)',
                  marginTop: '2px',
                }}
              >
                Clique em &quot;Gerar QR Code&quot; abaixo para conectar
              </div>
            </div>
          )}
        </div>
      )}

      {currentTab === 'code' && !pairingCode && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
            justifyContent: 'center',
            flex: 1,
          }}
        >
          <div>
            <label
              style={{
                fontSize: '0.72rem',
                color: 'rgba(255,255,255,0.5)',
                marginBottom: 4,
                display: 'block',
              }}
            >
              Número do Celular (com DDI e DDD)
            </label>
            <input
              type="text"
              className="form-input"
              placeholder="Ex: 5516999999999"
              style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem' }}
              value={pairingPhone}
              onChange={(e) => onPairingPhoneChange(e.target.value)}
            />
            <small
              style={{
                fontSize: '0.65rem',
                color: 'rgba(255,255,255,0.4)',
                marginTop: '4px',
                display: 'block',
              }}
            >
              💡 <strong>Dica Brasil:</strong> Se o código der
              &quot;Incorreto&quot; no WhatsApp, tente digitar o número sem o 9º
              dígito (ex: 551688887777).
            </small>
          </div>

          {pairError && (
            <div
              style={{
                color: '#ef4444',
                fontSize: '0.7rem',
                padding: '4px 8px',
                background: 'rgba(239,68,68,0.08)',
                borderRadius: '4px',
              }}
            >
              {pairError}
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary"
            style={{
              padding: '0.4rem 0.75rem',
              fontSize: '0.78rem',
              justifyContent: 'center',
              width: '100%',
            }}
            onClick={onGeneratePairingCode}
            disabled={isPairLoading}
          >
            {isPairLoading ? 'Obtendo Código...' : 'Gerar Código de Conexão'}
          </button>
        </div>
      )}

      {pairingCode && (
        <PairingCodeResult
          pairingCode={pairingCode}
          onClearPairingCode={onClearPairingCode}
        />
      )}
    </div>
  );
}
