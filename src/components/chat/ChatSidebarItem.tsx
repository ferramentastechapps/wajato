'use client';

import React from 'react';
import { Avatar } from './ChatPrimitives';
import { CHAT_COLORS } from './chat-styles';
import { chatDisplayName, fmtDate, type Chat } from './chat-types';

export function ChatSidebarItem({
  chat,
  selected,
  selInstance,
  onSelect,
}: {
  chat: Chat;
  selected: boolean;
  selInstance: string;
  onSelect: (chat: Chat) => void;
}) {
  const C = CHAT_COLORS;
  const name = chatDisplayName(chat);
  const unread = (chat.unreadCount || 0) > 0;

  return (
    <div
      className="wa-chat-item"
      onClick={() => onSelect(chat)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.65rem 1rem',
        cursor: 'pointer',
        background: selected ? '#26282D' : 'transparent',
        borderBottom: '1px solid rgba(255,255,255,0.02)',
        transition: 'background 0.12s',
      }}
    >
      <Avatar name={name} src={chat.profilePicUrl} size={44} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: 2,
          }}
        >
          <div
            style={{
              fontWeight: 600,
              fontSize: '0.85rem',
              color: 'white',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flex: 1,
              marginRight: 6,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {name}
            </span>
            {selInstance === 'all' && chat.instanceName && (
              <span
                style={{
                  fontSize: '0.6rem',
                  padding: '1px 5px',
                  background: 'rgba(59, 130, 246,0.12)',
                  color: '#3b82f6',
                  borderRadius: '4px',
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                {chat.instanceName}
              </span>
            )}
          </div>
          {chat.conversationTimestamp && (
            <span
              style={{
                fontSize: '0.63rem',
                color: unread ? C.green : 'rgba(255,255,255,0.32)',
                whiteSpace: 'nowrap',
                fontWeight: unread ? 600 : 400,
              }}
            >
              {fmtDate(chat.conversationTimestamp)}
            </span>
          )}
        </div>

        {chat.stage && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              marginBottom: 2,
            }}
          >
            <span
              style={{
                fontSize: '0.62rem',
                padding: '1px 6px',
                borderRadius: 4,
                fontWeight: 700,
                background: chat.stage.color
                  ? `${chat.stage.color}22`
                  : 'rgba(59,130,246,0.15)',
                color: chat.stage.color || '#60a5fa',
                border: `1px solid ${chat.stage.color ? `${chat.stage.color}44` : 'rgba(59,130,246,0.3)'}`,
              }}
            >
              ● {chat.stage.name}
            </span>
            {chat.value ? (
              <span
                style={{
                  fontSize: '0.62rem',
                  color: '#3b82f6',
                  fontWeight: 700,
                }}
              >
                R${' '}
                {chat.value.toLocaleString('pt-BR', {
                  minimumFractionDigits: 0,
                })}
              </span>
            ) : null}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              fontSize: '0.74rem',
              color: 'rgba(255,255,255,0.38)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flex: 1,
              marginRight: 6,
            }}
          >
            {chat.lastMessage || 'Mídia ou anexo'}
          </div>
          {unread && (
            <span
              style={{
                background: C.green,
                color: '#101114',
                fontSize: '0.65rem',
                fontWeight: 800,
                padding: '1px 7px',
                borderRadius: 10,
                minWidth: 18,
                textAlign: 'center',
                flexShrink: 0,
                boxShadow: '0 0 8px rgba(59, 130, 246,0.4)',
              }}
            >
              {chat.unreadCount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
