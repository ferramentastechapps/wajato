'use client';

import React from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import { Avatar } from './ChatPrimitives';
import { CHAT_COLORS } from './chat-styles';
import { fmtDate, type StatusContact } from './chat-types';

export function StatusFeedSidebar({
  statusesList,
  loadingStatuses,
  selectedContactJid,
  onSelectMe,
  onSelectContact,
  onClose,
}: {
  statusesList: StatusContact[];
  loadingStatuses: boolean;
  selectedContactJid: string | null;
  onSelectMe: () => void;
  onSelectContact: (jid: string) => void;
  onClose: () => void;
}) {
  const C = CHAT_COLORS;

  return (
    <div
      style={{
        background: '#101114',
        borderRight: '1px solid rgba(255,255,255,0.06)',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
      }}
    >
      <div
        style={{
          padding: '1rem',
          borderBottom: '1px solid rgba(255,255,255,0.05)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontSize: '0.98rem', fontWeight: 700, color: 'white' }}>
          Status
        </span>
        <button
          type="button"
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'rgba(255,255,255,0.45)',
          }}
        >
          <X size={17} />
        </button>
      </div>

      <div
        style={{
          padding: '0.85rem 1rem',
          borderBottom: '1px solid rgba(255,255,255,0.05)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          cursor: 'pointer',
          background:
            selectedContactJid === 'me'
              ? 'rgba(255,255,255,0.04)'
              : 'transparent',
        }}
        onClick={onSelectMe}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            background: C.green,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#101114',
          }}
        >
          <Plus size={20} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'white' }}>
            Meu Status
          </div>
          <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.38)' }}>
            Enviar nova atualização
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem 0' }}>
        <div
          style={{
            fontSize: '0.65rem',
            color: C.green,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            padding: '0.5rem 1rem 0.25rem',
          }}
        >
          Atualizações Recentes
        </div>

        {loadingStatuses ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2rem',
              gap: 7,
              color: 'rgba(255,255,255,0.35)',
              fontSize: '0.78rem',
            }}
          >
            <Loader2 size={13} className="animate-spin" /> Carregando...
          </div>
        ) : statusesList.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '2rem 1rem',
              color: 'rgba(255,255,255,0.22)',
              fontSize: '0.78rem',
            }}
          >
            Nenhum status recente.
          </div>
        ) : (
          statusesList.map((contact) => {
            const isActive = selectedContactJid === contact.senderJid;
            const latest = contact.statuses[contact.statuses.length - 1];
            return (
              <div
                key={contact.senderJid}
                onClick={() => onSelectContact(contact.senderJid)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.65rem 1rem',
                  cursor: 'pointer',
                  background: isActive
                    ? 'rgba(255,255,255,0.04)'
                    : 'transparent',
                  transition: 'background 0.1s',
                }}
                className="wa-ctx-item"
              >
                <div
                  style={{
                    position: 'relative',
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    padding: 2,
                    border: `2px solid ${C.green}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Avatar
                    name={contact.senderName}
                    src={contact.profilePicUrl}
                    size={36}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.84rem',
                      color: 'white',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {contact.senderName}
                  </div>
                  <div
                    style={{
                      fontSize: '0.7rem',
                      color: 'rgba(255,255,255,0.35)',
                    }}
                  >
                    {fmtDate(new Date(latest.createdAt).getTime() / 1000)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
