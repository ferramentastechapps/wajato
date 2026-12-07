'use client';

import React from 'react';
import { CheckCheck, MessageSquare } from 'lucide-react';
import { CHAT_COLORS } from './chat-styles';
import type { Chat } from './chat-types';

export function ChatEmptyState({ chats }: { chats: Chat[] }) {
  const C = CHAT_COLORS;
  const unreadCount = chats.filter((c) => (c.unreadCount || 0) > 0).length;
  const groupCount = chats.filter((c) => c.id.endsWith('@g.us')).length;

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minWidth: 0,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          gap: '1.1rem',
          padding: '2rem',
          background: '#1C1E21',
        }}
      >
        <div
          style={{
            width: 82,
            height: 82,
            borderRadius: '50%',
            background: 'rgba(59, 130, 246,0.07)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid rgba(59, 130, 246,0.13)',
          }}
        >
          <MessageSquare size={36} style={{ color: C.green }} />
        </div>
        <h3
          style={{
            margin: 0,
            fontSize: '1.1rem',
            color: 'white',
            fontWeight: 600,
          }}
        >
          WaJato Hub de Atendimento
        </h3>
        <p
          style={{
            margin: 0,
            fontSize: '0.82rem',
            color: 'rgba(255,255,255,0.4)',
            textAlign: 'center',
            maxWidth: 360,
            lineHeight: 1.6,
          }}
        >
          Selecione uma conversa na barra lateral para ler o histórico, enviar
          mensagens, áudios, anexos e gerenciar o lead no CRM.
        </p>
        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            flexWrap: 'wrap',
            justifyContent: 'center',
            marginTop: '0.25rem',
          }}
        >
          {[
            `${chats.length} conversas`,
            `${unreadCount} não lidas`,
            `${groupCount} grupos`,
          ].map((s, i) => (
            <span
              key={i}
              style={{
                fontSize: '0.7rem',
                color: 'rgba(255,255,255,0.35)',
                background: 'rgba(255,255,255,0.04)',
                padding: '3px 12px',
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              {s}
            </span>
          ))}
        </div>
        <div
          style={{
            fontSize: '0.68rem',
            color: 'rgba(255,255,255,0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <CheckCheck size={12} color={C.accent} /> Conexão multichip segura e
          criptografada
        </div>
      </div>
    </div>
  );
}
