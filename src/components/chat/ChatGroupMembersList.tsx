'use client';

import React from 'react';
import { Loader2, MessageSquare } from 'lucide-react';
import { Avatar } from './ChatPrimitives';
import { CHAT_COLORS } from './chat-styles';
import type { GroupMember } from './chat-types';

export function ChatGroupMembersList({
  groupMembers,
  loadingMembers,
  onOpenDirectChat,
}: {
  groupMembers: GroupMember[];
  loadingMembers: boolean;
  onOpenDirectChat: (phone: string, name: string) => void;
}) {
  const C = CHAT_COLORS;

  return (
    <div
      style={{
        marginTop: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      }}
    >
      <div
        style={{
          fontSize: '0.7rem',
          color: C.green,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
        }}
      >
        Membros do Grupo ({groupMembers.length})
      </div>
      {loadingMembers ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            color: 'rgba(255,255,255,0.38)',
            fontSize: '0.78rem',
            padding: '0.5rem 0',
          }}
        >
          <Loader2
            className="animate-spin"
            size={14}
            style={{ color: C.green }}
          />
          Carregando membros...
        </div>
      ) : groupMembers.length === 0 ? (
        <div
          style={{
            fontSize: '0.76rem',
            color: 'rgba(255,255,255,0.38)',
            fontStyle: 'italic',
          }}
        >
          Nenhum membro encontrado.
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            maxHeight: '310px',
            overflowY: 'auto',
            paddingRight: '4px',
          }}
        >
          {groupMembers.map((member, i) => {
            const name = member.name || member.id.split('@')[0];
            const isAdmin =
              member.admin === 'admin' || member.admin === 'superadmin';
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.5rem 0.6rem',
                  background: 'rgba(255,255,255,0.03)',
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.04)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  <Avatar name={name} size={28} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: 'white',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {name}
                    </div>
                    <div
                      style={{
                        fontSize: '0.65rem',
                        color: 'rgba(255,255,255,0.35)',
                      }}
                    >
                      {member.id.split('@')[0]}
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  {isAdmin && (
                    <span
                      style={{
                        fontSize: '0.55rem',
                        padding: '1px 5px',
                        background: 'rgba(59, 130, 246,0.15)',
                        color: C.green,
                        borderRadius: 4,
                        fontWeight: 700,
                      }}
                    >
                      Admin
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onOpenDirectChat(member.id, member.name || '')
                    }
                    title="Conversar no privado"
                    style={{
                      background: 'rgba(255,255,255,0.06)',
                      border: 'none',
                      cursor: 'pointer',
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      transition: 'background 0.15s',
                    }}
                  >
                    <MessageSquare size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
