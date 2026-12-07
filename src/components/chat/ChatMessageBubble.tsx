'use client';

import React from 'react';
import { Copy, MoreVertical, Reply } from 'lucide-react';
import { ChatMessageContent } from './ChatMessageContent';
import { Avatar, MessageStatusIcon } from './ChatPrimitives';
import { CHAT_COLORS } from './chat-styles';
import {
  avatarColor,
  fmtTime,
  getMsgText,
  type LightboxMedia,
  type Message,
} from './chat-types';

export function ChatMessageBubble({
  msg,
  prev,
  next,
  isGroup,
  mediaUrl,
  onOpenLightbox,
  onOpenDirectChat,
  onReply,
  onCopy,
  onContextMenu,
}: {
  msg: Message;
  prev: Message | null;
  next: Message | null;
  isGroup: boolean;
  mediaUrl: (msg: Message) => string;
  onOpenLightbox: (media: LightboxMedia) => void;
  onOpenDirectChat: (phone: string, name: string) => void;
  onReply: (msg: Message) => void;
  onCopy: (text: string) => void;
  onContextMenu: (ctx: { x: number; y: number; msg: Message }) => void;
}) {
  const C = CHAT_COLORS;
  const fromMe = msg.key.fromMe;
  const samePrev = prev?.key.fromMe === fromMe;
  const sameNext = next?.key.fromMe === fromMe;
  const br = fromMe
    ? `${samePrev ? 4 : 8}px ${samePrev ? 4 : 0}px ${sameNext ? 4 : 8}px ${sameNext ? 4 : 8}px`
    : `${samePrev ? 4 : 0}px ${samePrev ? 4 : 8}px ${sameNext ? 4 : 8}px ${sameNext ? 4 : 8}px`;
  const participantJid = msg.key.participant || msg.participant || '';
  const senderFallback =
    msg.pushName || participantJid.split('@')[0] || 'Desconhecido';
  const msgText = getMsgText(msg);

  return (
    <div
      className="wa-bubble-row"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: fromMe ? 'flex-end' : 'flex-start',
        width: '100%',
        marginBottom: sameNext ? 2 : 6,
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu({ x: e.clientX, y: e.clientY, msg });
      }}
    >
      {isGroup && !fromMe && !samePrev && (
        <span
          onClick={() => onOpenDirectChat(participantJid, msg.pushName || '')}
          title="Conversar no privado"
          style={{
            fontSize: '0.63rem',
            color: avatarColor(senderFallback),
            marginLeft: 34,
            marginBottom: 2,
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          {senderFallback}
          <span style={{ fontSize: '0.55rem', opacity: 0.5, fontWeight: 400 }}>
            (chamar privado)
          </span>
        </span>
      )}

      <div
        className="wa-bubble-wrap"
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 5,
          flexDirection: fromMe ? 'row-reverse' : 'row',
          maxWidth: '67%',
        }}
      >
        {isGroup && !fromMe && !sameNext && (
          <div
            onClick={() => onOpenDirectChat(participantJid, msg.pushName || '')}
            title="Conversar no privado"
            style={{ cursor: 'pointer' }}
          >
            <Avatar name={senderFallback} size={24} />
          </div>
        )}
        {isGroup && !fromMe && sameNext && (
          <div style={{ width: 24, flexShrink: 0 }} />
        )}

        <div
          className="wa-bubble"
          style={{
            padding: '0.45rem 0.72rem',
            borderRadius: br,
            background: fromMe ? C.myBubble : C.theirBubble,
            color: 'white',
            fontSize: '0.85rem',
            lineHeight: 1.45,
            boxShadow: fromMe
              ? '0 2px 6px rgba(37,99,235,0.35)'
              : '3px 3px 4px rgba(0,0,0,0.55), -2px -2px 4px rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.02)',
          }}
        >
          <div style={{ marginBottom: 1 }}>
            <ChatMessageContent
              msg={msg}
              mediaUrl={mediaUrl}
              onOpenLightbox={onOpenLightbox}
              onOpenDirectChat={onOpenDirectChat}
            />
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.58rem',
              color: fromMe
                ? 'rgba(255,255,255,0.45)'
                : 'rgba(255,255,255,0.35)',
            }}
          >
            <span>{fmtTime(msg.messageTimestamp)}</span>
            {fromMe && <MessageStatusIcon msg={msg} />}
          </div>
        </div>

        <div
          className="wa-hover-btns"
          style={{
            display: 'flex',
            gap: 3,
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            title="Responder"
            onClick={() => onReply(msg)}
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(32,44,51,0.95)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'rgba(255,255,255,0.65)',
              backdropFilter: 'blur(4px)',
            }}
          >
            <Reply size={12} />
          </button>
          {msgText && (
            <button
              type="button"
              title="Copiar texto"
              onClick={() => onCopy(msgText)}
              style={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(32,44,51,0.95)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'rgba(255,255,255,0.65)',
                backdropFilter: 'blur(4px)',
              }}
            >
              <Copy size={12} />
            </button>
          )}
          <button
            type="button"
            title="Mais opções"
            onClick={(e) => {
              e.stopPropagation();
              onContextMenu({ x: e.clientX, y: e.clientY, msg });
            }}
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(32,44,51,0.95)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'rgba(255,255,255,0.65)',
              backdropFilter: 'blur(4px)',
            }}
          >
            <MoreVertical size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}
