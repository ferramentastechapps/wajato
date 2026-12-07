'use client';

import React from 'react';
import { Loader2, Paperclip, Send, Smile, X, Zap } from 'lucide-react';
import {
  EmojiPickerPopover,
  QuickRepliesPopover,
} from './ChatComposerPopovers';
import { CHAT_COLORS } from './chat-styles';
import {
  getMsgText,
  type Chat,
  type Message,
  type QuickTemplate,
} from './chat-types';

interface ChatComposerProps {
  selChat: Chat;
  newMsg: string;
  onNewMsgChange: (value: string) => void;
  replyTo: Message | null;
  onClearReply: () => void;
  showEmoji: boolean;
  onToggleEmoji: () => void;
  onCloseEmoji: () => void;
  showQuickReplies: boolean;
  onToggleQuickReplies: () => void;
  onCloseQuickReplies: () => void;
  quickSearch: string;
  onQuickSearchChange: (value: string) => void;
  templates: QuickTemplate[];
  sending: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onAttachClick: () => void;
  onSend: (e?: React.FormEvent) => void;
}

export function ChatComposer({
  selChat,
  newMsg,
  onNewMsgChange,
  replyTo,
  onClearReply,
  showEmoji,
  onToggleEmoji,
  onCloseEmoji,
  showQuickReplies,
  onToggleQuickReplies,
  onCloseQuickReplies,
  quickSearch,
  onQuickSearchChange,
  templates,
  sending,
  inputRef,
  onAttachClick,
  onSend,
}: ChatComposerProps) {
  const C = CHAT_COLORS;

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <>
      {replyTo && (
        <div
          style={{
            background: '#1d2b33',
            borderTop: '1px solid rgba(255,255,255,0.05)',
            padding: '0.55rem 1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            flexShrink: 0,
            animation: 'wa-fadeUp 0.15s ease',
          }}
        >
          <div
            style={{
              flex: 1,
              borderLeft: `3px solid ${C.green}`,
              paddingLeft: '0.6rem',
              minWidth: 0,
            }}
          >
            <div
              style={{
                fontSize: '0.68rem',
                color: C.green,
                fontWeight: 700,
                marginBottom: 2,
              }}
            >
              {replyTo.key.fromMe ? 'Você' : replyTo.pushName || 'Contato'}
            </div>
            <div
              style={{
                fontSize: '0.77rem',
                color: 'rgba(255,255,255,0.45)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {getMsgText(replyTo) || '[Mídia]'}
            </div>
          </div>
          <button
            type="button"
            onClick={onClearReply}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.35)',
              cursor: 'pointer',
              padding: 2,
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div
        style={{
          background: C.panel,
          borderTop: '1px solid rgba(255,255,255,0.02)',
          flexShrink: 0,
          position: 'relative',
        }}
      >
        {showEmoji && (
          <EmojiPickerPopover
            onSelect={(em) => {
              onNewMsgChange(newMsg + em);
              onCloseEmoji();
              inputRef.current?.focus();
            }}
          />
        )}

        {showQuickReplies && (
          <QuickRepliesPopover
            selChat={selChat}
            quickSearch={quickSearch}
            onQuickSearchChange={onQuickSearchChange}
            templates={templates}
            onSelectTemplate={(text) => {
              onNewMsgChange(text);
              onCloseQuickReplies();
              inputRef.current?.focus();
            }}
            onClose={onCloseQuickReplies}
          />
        )}

        <form
          onSubmit={onSend}
          className="wa-composer"
          style={{
            padding: '0.5rem 1rem',
            display: 'flex',
            alignItems: 'flex-end',
            gap: '0.7rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              gap: '0.65rem',
              color: 'rgba(255,255,255,0.48)',
              paddingBottom: '0.3rem',
              alignItems: 'center',
            }}
          >
            <button
              type="button"
              data-emoji-btn
              onClick={onToggleEmoji}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: showEmoji ? C.green : 'rgba(255,255,255,0.5)',
                display: 'flex',
                alignItems: 'center',
                padding: 2,
              }}
            >
              <Smile size={20} />
            </button>
            <button
              type="button"
              onClick={onAttachClick}
              title="Anexar arquivo, foto ou documento"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'rgba(255,255,255,0.5)',
                display: 'flex',
                alignItems: 'center',
                padding: 2,
              }}
            >
              <Paperclip size={20} />
            </button>
            <button
              type="button"
              data-quick-btn
              onClick={onToggleQuickReplies}
              title="Respostas Rápidas / Templates"
              style={{
                background: showQuickReplies
                  ? 'rgba(59, 130, 246,0.15)'
                  : 'rgba(255,255,255,0.05)',
                border: showQuickReplies
                  ? '1px solid rgba(59, 130, 246,0.3)'
                  : '1px solid rgba(255,255,255,0.1)',
                borderRadius: 8,
                cursor: 'pointer',
                color: showQuickReplies ? C.green : 'rgba(255,255,255,0.7)',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 8px',
                fontSize: '0.74rem',
                fontWeight: 600,
                transition: 'all 0.15s ease',
              }}
            >
              <Zap size={13} color={showQuickReplies ? C.green : '#fbbf24'} />
              <span className="wa-quick-label">Rápidas</span>
            </button>
          </div>
          <textarea
            ref={inputRef}
            value={newMsg}
            onChange={(e) => {
              const val = e.target.value;
              onNewMsgChange(val);
              if (val.startsWith('/') && val.length > 1) {
                if (!showQuickReplies) onToggleQuickReplies();
                onQuickSearchChange(val.slice(1));
              }
            }}
            onKeyDown={handleKey}
            placeholder="Mensagem... (Enter para enviar, Shift+Enter para quebra de linha)"
            disabled={sending}
            rows={1}
            style={{
              flex: 1,
              minWidth: 0,
              padding: '0.5rem 1rem',
              background: C.input,
              border: 'none',
              borderRadius: 24,
              boxShadow:
                'inset 0 2px 6px rgba(0,0,0,0.55), inset 0 -1px 0 rgba(255,255,255,0.04)',
              color: 'white',
              fontSize: '0.85rem',
              outline: 'none',
              lineHeight: 1.45,
              maxHeight: 120,
              overflowY: 'auto',
            }}
            onInput={(e) => {
              const t = e.currentTarget;
              t.style.height = 'auto';
              t.style.height = Math.min(t.scrollHeight, 120) + 'px';
            }}
          />
          <button
            type="submit"
            disabled={!newMsg.trim() || sending}
            style={{
              background: 'none',
              border: 'none',
              cursor: newMsg.trim() && !sending ? 'pointer' : 'default',
              opacity: newMsg.trim() && !sending ? 1 : 0.32,
              display: 'flex',
              alignItems: 'center',
              padding: '2px 2px 5px',
            }}
          >
            {sending ? (
              <Loader2 size={19} className="animate-spin" color={C.green} />
            ) : (
              <Send size={19} color={newMsg.trim() ? C.green : '#8696a0'} />
            )}
          </button>
        </form>
      </div>
    </>
  );
}
