'use client';

import React from 'react';
import { MessageSquare, User, Users } from 'lucide-react';

export function parseVcardPhone(vcard?: string): string {
  const waidMatch = vcard?.match(/waid=(\d+)/);
  if (waidMatch) return '+' + waidMatch[1];
  const telMatch = vcard?.match(/TEL;[^:]+:([^\n\r]+)/);
  return telMatch ? telMatch[1].trim() : '';
}

export function ChatContactCard({
  contact,
  onOpenDirectChat,
}: {
  contact: { displayName?: string; vcard?: string };
  onOpenDirectChat: (phone: string, name: string) => void;
}) {
  const displayName = contact.displayName || 'Contato';
  const phone = parseVcardPhone(contact.vcard);
  const cleanPhone = phone.replace(/\D/g, '');
  return (
    <div
      onClick={() => cleanPhone && onOpenDirectChat(cleanPhone, displayName)}
      title={cleanPhone ? 'Iniciar conversa privada' : undefined}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        background: 'rgba(255,255,255,0.06)',
        padding: '10px 14px',
        borderRadius: 8,
        minWidth: 210,
        cursor: cleanPhone ? 'pointer' : 'default',
        transition: 'background 0.15s',
      }}
      onMouseEnter={(e) =>
        cleanPhone &&
        (e.currentTarget.style.background = 'rgba(59, 130, 246,0.1)')
      }
      onMouseLeave={(e) =>
        cleanPhone &&
        (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')
      }
    >
      <User size={22} color="#3b82f6" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: '0.84rem',
            fontWeight: 600,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {displayName}
        </div>
        {phone && (
          <div style={{ fontSize: '0.67rem', color: 'rgba(255,255,255,0.45)' }}>
            {phone}
          </div>
        )}
      </div>
      {cleanPhone && (
        <div
          style={{
            background: 'rgba(255,255,255,0.08)',
            width: 26,
            height: 26,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
          }}
        >
          <MessageSquare size={13} />
        </div>
      )}
    </div>
  );
}

export function ChatContactsArrayCard({
  contacts,
}: {
  contacts: Array<{ displayName?: string; vcard?: string }>;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        background: 'rgba(255,255,255,0.06)',
        padding: '10px 14px',
        borderRadius: 8,
        minWidth: 210,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          paddingBottom: 6,
        }}
      >
        <Users size={18} color="#3b82f6" />
        <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
          {contacts.length} Contatos
        </span>
      </div>
      {contacts.map((c, ci) => {
        const phone = parseVcardPhone(c.vcard);
        return (
          <div key={ci} style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>
              {c.displayName || 'Contato'}
            </span>
            {phone && (
              <span
                style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.45)' }}
              >
                {phone}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
