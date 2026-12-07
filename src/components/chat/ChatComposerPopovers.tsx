'use client';

import React from 'react';
import { X, Zap } from 'lucide-react';
import { CHAT_COLORS, EMOJIS } from './chat-styles';
import type { Chat, QuickTemplate } from './chat-types';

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
  onClose,
}: {
  selChat: Chat;
  quickSearch: string;
  onQuickSearchChange: (value: string) => void;
  templates: QuickTemplate[];
  onSelectTemplate: (body: string) => void;
  onClose: () => void;
}) {
  const C = CHAT_COLORS;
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
                  tpl.body.replace(/{nome}/gi, recipientName || 'amigo(a)')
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
