'use client';

import React from 'react';
import { Bot, Columns, DollarSign, Smartphone } from 'lucide-react';
import type { CrmContactData, CrmStage, WhatsAppInstance } from './chat-types';

export function ChatCrmFunnelCards({
  crmStages,
  crmData,
  instances,
  savingCrm,
  valueDraft,
  onValueDraftChange,
  onUpdateStage,
  onUpdatePreferredInstance,
  onSaveValue,
  onPauseChatbot,
}: {
  crmStages: CrmStage[];
  crmData: CrmContactData | null;
  instances: WhatsAppInstance[];
  savingCrm: boolean;
  valueDraft: number | '';
  onValueDraftChange: (v: number | '') => void;
  onUpdateStage: (stageId: string | null) => void;
  onUpdatePreferredInstance: (instanceName: string | null) => void;
  onSaveValue: () => void;
  onPauseChatbot: (minutes: number | null) => void;
}) {
  const paused =
    crmData?.chatbotPausedUntil &&
    new Date(crmData.chatbotPausedUntil) > new Date();
  const selectedChip = crmData?.preferredInstanceName || '';

  return (
    <>
      <div
        style={{
          background: 'rgba(255,255,255,0.03)',
          padding: '0.85rem',
          borderRadius: 10,
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.7rem',
            color: '#60a5fa',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 6,
          }}
        >
          <Columns size={13} />
          Estágio Comercial no Funil
        </label>
        <select
          disabled={savingCrm}
          value={crmData?.stageId || ''}
          onChange={(e) => onUpdateStage(e.target.value || null)}
          style={{
            width: '100%',
            padding: '0.5rem',
            borderRadius: 8,
            background: '#26282D',
            border: '1px solid rgba(255,255,255,0.1)',
            color: 'white',
            fontSize: '0.82rem',
            outline: 'none',
            cursor: 'pointer',
          }}
        >
          <option value="">📥 Sem Estágio (Inbox Geral)</option>
          {crmStages.map((s) => (
            <option key={s.id} value={s.id}>
              ● {s.name}
            </option>
          ))}
        </select>
      </div>

      <div
        style={{
          background: 'rgba(255,255,255,0.03)',
          padding: '0.85rem',
          borderRadius: 10,
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.7rem',
            color: '#10b981',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 6,
          }}
        >
          <Smartphone size={13} />
          Chip para Notificações
        </label>
        <select
          disabled={savingCrm}
          value={selectedChip}
          onChange={(e) => onUpdatePreferredInstance(e.target.value || null)}
          style={{
            width: '100%',
            padding: '0.5rem',
            borderRadius: 8,
            background: '#26282D',
            border: '1px solid rgba(255,255,255,0.1)',
            color: 'white',
            fontSize: '0.82rem',
            outline: 'none',
            cursor: 'pointer',
          }}
        >
          <option value="">Automático (conversa / oficial)</option>
          {instances.map((inst) => (
            <option key={inst.name} value={inst.name}>
              📱 {inst.name}
              {inst.isOfficial ? ' (Oficial)' : ''}
            </option>
          ))}
          {selectedChip && !instances.some((i) => i.name === selectedChip) && (
            <option value={selectedChip}>
              📱 {selectedChip} (desconectado)
            </option>
          )}
        </select>
      </div>

      <div
        style={{
          background: 'rgba(255,255,255,0.03)',
          padding: '0.85rem',
          borderRadius: 10,
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.7rem',
            color: '#3b82f6',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 6,
          }}
        >
          <DollarSign size={13} />
          Valor da Negociação (R$)
        </label>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <span
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#3b82f6',
                fontWeight: 700,
                fontSize: '0.8rem',
              }}
            >
              R$
            </span>
            <input
              type="number"
              step="any"
              placeholder="0,00"
              value={valueDraft}
              onChange={(e) =>
                onValueDraftChange(
                  e.target.value === '' ? '' : parseFloat(e.target.value)
                )
              }
              style={{
                width: '100%',
                padding: '0.45rem 0.5rem 0.45rem 2rem',
                borderRadius: 8,
                background: '#26282D',
                border: '1px solid rgba(255,255,255,0.1)',
                color: 'white',
                fontSize: '0.82rem',
                outline: 'none',
              }}
            />
          </div>
          <button
            type="button"
            disabled={savingCrm}
            onClick={onSaveValue}
            style={{
              padding: '0.45rem 0.75rem',
              borderRadius: 8,
              background: '#3b82f6',
              color: '#0f172a',
              fontWeight: 700,
              fontSize: '0.76rem',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Salvar
          </button>
        </div>
      </div>

      <div
        style={{
          background: 'rgba(255,255,255,0.03)',
          padding: '0.85rem',
          borderRadius: 10,
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.7rem',
            color: '#a78bfa',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 6,
          }}
        >
          <Bot size={13} />
          Automação / Chatbot IA
        </label>
        {paused && crmData?.chatbotPausedUntil ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div
              style={{
                fontSize: '0.74rem',
                color: '#f59e0b',
                background: 'rgba(245,158,11,0.12)',
                border: '1px solid rgba(245,158,11,0.25)',
                padding: '5px 8px',
                borderRadius: 6,
              }}
            >
              ⏸️ IA pausada até{' '}
              {new Date(crmData.chatbotPausedUntil).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              ({new Date(crmData.chatbotPausedUntil).toLocaleDateString()})
            </div>
            <button
              type="button"
              disabled={savingCrm}
              onClick={() => onPauseChatbot(null)}
              style={{
                width: '100%',
                padding: '0.45rem',
                borderRadius: 6,
                background: '#3b82f6',
                color: '#0f172a',
                fontWeight: 700,
                fontSize: '0.74rem',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Reativar IA Agora
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div
              style={{
                fontSize: '0.74rem',
                color: '#3b82f6',
                background: 'rgba(59, 130, 246,0.12)',
                border: '1px solid rgba(59, 130, 246,0.25)',
                padding: '5px 8px',
                borderRadius: 6,
              }}
            >
              🤖 IA Ativa (Respondendo automaticamente)
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 4,
              }}
            >
              {[
                { mins: 30, label: 'Pausar 30m' },
                { mins: 120, label: 'Pausar 2h' },
                { mins: 1440, label: 'Pausar 24h' },
              ].map((opt) => (
                <button
                  key={opt.mins}
                  type="button"
                  disabled={savingCrm}
                  onClick={() => onPauseChatbot(opt.mins)}
                  style={{
                    padding: '0.38rem',
                    borderRadius: 6,
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    color: 'white',
                    fontSize: '0.68rem',
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
