'use client';

import React, { useState } from 'react';
import { Gift, Loader2, X, Zap } from 'lucide-react';
import { CHAT_COLORS, EMOJIS } from './chat-styles';
import type { Chat, QuickTemplate } from './chat-types';

const TRIAL_APP_OPTIONS = [
  { value: 'zuxo', label: 'Zuxo Player (Padrão)' },
  { value: 'msx', label: 'Media Station X' },
  { value: 'unitv', label: 'UniTV' },
  { value: 'ibo', label: 'IBO Player' },
  { value: 'xciptv', label: 'XCIPTV Player' },
  { value: 'lotus', label: 'Lótus Player' },
  { value: 'smarters', label: 'IPTV Smarters' },
  { value: 'navegador', label: 'Navegador / Portal' },
];

export interface TrialFeedbackState {
  type: 'success' | 'error';
  text: string;
  alreadyExists?: boolean;
  app?: string;
}

export function GenerateTrialPopover({
  generating,
  feedback,
  onGenerate,
  onClose,
}: {
  generating: boolean;
  feedback: TrialFeedbackState | null;
  onGenerate: (app: string, force?: boolean) => Promise<boolean>;
  onClose: () => void;
}) {
  const C = CHAT_COLORS;
  const [selectedApp, setSelectedApp] = useState('zuxo');

  return (
    <div
      data-trial-popover
      style={{
        position: 'absolute',
        bottom: '100%',
        left: '0.75rem',
        background: '#1C1E21',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 14,
        padding: '0.9rem',
        width: 330,
        boxShadow: '0 12px 32px rgba(0,0,0,0.6)',
        zIndex: 36,
        animation: 'wa-fadeUp 0.15s ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.65rem',
        }}
      >
        <span
          style={{
            fontSize: '0.82rem',
            fontWeight: 700,
            color: '#34d399',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <Gift size={14} color="#34d399" /> Gerar Teste Grátis
        </span>
        <X
          size={15}
          style={{ cursor: 'pointer', color: '#9ca3af' }}
          onClick={onClose}
        />
      </div>

      <div
        style={{
          fontSize: '0.72rem',
          color: 'rgba(255,255,255,0.55)',
          marginBottom: '0.5rem',
        }}
      >
        Escolha o aplicativo para gerar e enviar os dados ao cliente:
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.35rem',
          marginBottom: '0.75rem',
        }}
      >
        {TRIAL_APP_OPTIONS.map((opt) => {
          const active = selectedApp === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSelectedApp(opt.value)}
              disabled={generating}
              style={{
                padding: '4px 8px',
                borderRadius: 7,
                fontSize: '0.72rem',
                fontWeight: active ? 700 : 500,
                cursor: 'pointer',
                background: active
                  ? 'rgba(52, 211, 153, 0.16)'
                  : 'rgba(255,255,255,0.05)',
                border: active
                  ? '1px solid rgba(52, 211, 153, 0.45)'
                  : '1px solid rgba(255,255,255,0.08)',
                color: active ? '#34d399' : 'rgba(255,255,255,0.75)',
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          style={{
            marginBottom: '0.65rem',
            padding: '0.5rem 0.65rem',
            borderRadius: 8,
            fontSize: '0.74rem',
            background:
              feedback.type === 'success'
                ? 'rgba(16, 185, 129, 0.15)'
                : 'rgba(239, 68, 68, 0.15)',
            border:
              feedback.type === 'success'
                ? '1px solid rgba(16, 185, 129, 0.35)'
                : '1px solid rgba(239, 68, 68, 0.35)',
            color: feedback.type === 'success' ? '#6ee7b7' : '#fca5a5',
          }}
        >
          <div>{feedback.text}</div>
          {feedback.type === 'error' && feedback.alreadyExists && (
            <button
              type="button"
              disabled={generating}
              onClick={async () => {
                const ok = await onGenerate(feedback.app || selectedApp, true);
                if (ok) onClose();
              }}
              style={{
                marginTop: 6,
                padding: '4px 8px',
                borderRadius: 6,
                border: '1px solid rgba(251, 191, 36, 0.4)',
                background: 'rgba(251, 191, 36, 0.14)',
                color: '#fde68a',
                fontSize: '0.71rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Gerar novo teste mesmo assim
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        disabled={generating}
        onClick={async () => {
          const ok = await onGenerate(selectedApp, false);
          if (ok) onClose();
        }}
        style={{
          width: '100%',
          padding: '0.55rem 0.85rem',
          borderRadius: 9,
          border: 'none',
          background: generating ? 'rgba(59,130,246,0.4)' : C.green,
          color: 'white',
          fontSize: '0.8rem',
          fontWeight: 700,
          cursor: generating ? 'wait' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        }}
      >
        {generating ? (
          <>
            <Loader2 size={14} className="animate-spin" /> Gerando e enviando...
          </>
        ) : (
          <>
            <Gift size={14} /> Gerar e Enviar Teste
          </>
        )}
      </button>

      <div
        style={{
          marginTop: '0.55rem',
          fontSize: '0.68rem',
          color: 'rgba(255,255,255,0.38)',
          textAlign: 'center',
        }}
      >
        Atalho: digite <code>/teste</code> no chat e aperte Enter.
      </div>
    </div>
  );
}

export function EmojiPickerPopover({
  onSelect,
}: {
  onSelect: (emoji: string) => void;
}) {
  return (
    <div
      data-emoji-picker
      style={{
        position: 'absolute',
        bottom: '100%',
        left: '0.75rem',
        background: '#26282D',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 14,
        padding: '0.75rem',
        width: 310,
        maxHeight: 250,
        overflowY: 'auto',
        boxShadow: '0 10px 28px rgba(0,0,0,0.55)',
        zIndex: 30,
        animation: 'wa-fadeUp 0.15s ease',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(9,1fr)',
          gap: 3,
        }}
      >
        {EMOJIS.map((em, i) => (
          <div
            key={i}
            onClick={() => onSelect(em)}
            style={{
              fontSize: '1.35rem',
              cursor: 'pointer',
              padding: 3,
              borderRadius: 6,
              textAlign: 'center',
              transition: 'background 0.1s',
            }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = 'transparent')
            }
          >
            {em}
          </div>
        ))}
      </div>
    </div>
  );
}

export function QuickRepliesPopover({
  selChat,
  quickSearch,
  onQuickSearchChange,
  templates,
  onSelectTemplate,
  onTriggerGenerateTrial,
  onClose,
}: {
  selChat: Chat;
  quickSearch: string;
  onQuickSearchChange: (value: string) => void;
  templates: QuickTemplate[];
  onSelectTemplate: (body: string, template?: QuickTemplate) => void;
  onTriggerGenerateTrial?: () => void;
  onClose: () => void;
}) {
  const C = CHAT_COLORS;
  const isGroup = selChat.id.endsWith('@g.us');
  const showTrialShortcut =
    !isGroup &&
    onTriggerGenerateTrial &&
    (!quickSearch.trim() ||
      'teste gratis zuxo'.includes(quickSearch.trim().toLowerCase()));
  return (
    <div
      data-quick-replies
      style={{
        position: 'absolute',
        bottom: '100%',
        left: '0.75rem',
        background: '#1C1E21',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 14,
        padding: '0.85rem',
        width: 340,
        maxHeight: 320,
        overflowY: 'auto',
        boxShadow: '0 12px 32px rgba(0,0,0,0.6)',
        zIndex: 35,
        animation: 'wa-fadeUp 0.15s ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.65rem',
        }}
      >
        <span
          style={{
            fontSize: '0.82rem',
            fontWeight: 700,
            color: C.green,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <Zap size={14} color="#fbbf24" /> Respostas Rápidas
        </span>
        <X
          size={15}
          style={{ cursor: 'pointer', color: '#9ca3af' }}
          onClick={onClose}
        />
      </div>

      <input
        type="text"
        placeholder="Pesquisar resposta rápida..."
        value={quickSearch}
        onChange={(e) => onQuickSearchChange(e.target.value)}
        style={{
          width: '100%',
          padding: '0.45rem 0.75rem',
          borderRadius: 8,
          background: '#26282D',
          border: '1px solid rgba(255,255,255,0.08)',
          color: 'white',
          fontSize: '0.78rem',
          marginBottom: '0.65rem',
          outline: 'none',
        }}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        {showTrialShortcut && (
          <div
            onClick={onTriggerGenerateTrial}
            style={{
              padding: '0.55rem 0.75rem',
              borderRadius: 8,
              background: 'rgba(52, 211, 153, 0.1)',
              border: '1px solid rgba(52, 211, 153, 0.28)',
              cursor: 'pointer',
              transition: 'background 0.15s',
            }}
          >
            <div
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                color: '#34d399',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                marginBottom: 2,
              }}
            >
              <Gift size={13} /> /teste — Gerar Teste Grátis
            </div>
            <div
              style={{
                fontSize: '0.72rem',
                color: 'rgba(255,255,255,0.65)',
              }}
            >
              Gera o acesso (Zuxo Player ou outro app) e envia direto no chat
            </div>
          </div>
        )}
        {templates
          .filter(
            (t) =>
              !quickSearch.trim() ||
              t.name.toLowerCase().includes(quickSearch.toLowerCase()) ||
              t.body.toLowerCase().includes(quickSearch.toLowerCase())
          )
          .map((tpl) => (
            <div
              key={tpl.id}
              onClick={() => {
                const recipientName =
                  selChat.name && !selChat.name.includes('@')
                    ? selChat.name
                    : '';
                onSelectTemplate(
                  tpl.body.replace(/{nome}/gi, recipientName || 'amigo(a)'),
                  tpl
                );
              }}
              style={{
                padding: '0.55rem 0.75rem',
                borderRadius: 8,
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.06)',
                cursor: 'pointer',
                transition: 'background 0.15s',
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = 'rgba(255,255,255,0.03)')
              }
            >
              <div
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: 'white',
                  marginBottom: 2,
                }}
              >
                {tpl.name}
              </div>
              <div
                style={{
                  fontSize: '0.72rem',
                  color: 'rgba(255,255,255,0.5)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {tpl.body}
              </div>
            </div>
          ))}
        {templates.length === 0 && (
          <div
            style={{
              fontSize: '0.74rem',
              color: '#9ca3af',
              textAlign: 'center',
              padding: '1rem',
            }}
          >
            Nenhum template cadastrado.
          </div>
        )}
      </div>
    </div>
  );
}
