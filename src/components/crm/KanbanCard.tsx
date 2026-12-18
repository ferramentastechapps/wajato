'use client';

import React from 'react';
import { ArrowRight, MessageSquare, StickyNote } from 'lucide-react';
import {
  formatCurrency,
  formatPhone,
  getAvatarBg,
  getInitials,
  type Contact,
} from './crm-types';
import { getFunnelStatusPill, KanbanCardStatusPill } from './KanbanCardStatus';

function KanbanCardHeader({
  contact,
  onOpenChat,
}: {
  contact: Contact;
  onOpenChat: (phone: string) => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: '0.45rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          flex: 1,
          minWidth: 0,
        }}
      >
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            backgroundColor: getAvatarBg(contact.name || contact.phone),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            color: 'white',
            fontSize: '0.72rem',
            flexShrink: 0,
          }}
        >
          {getInitials(contact.name)}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontWeight: 600,
              fontSize: '0.86rem',
              color: '#f1f5f9',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {contact.name || 'Contato'}
          </div>
          <div
            style={{
              color: '#9ca3af',
              fontSize: '0.74rem',
              fontFamily: 'monospace',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {formatPhone(contact.phone)}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenChat(contact.phone);
        }}
        title="Abrir Conversa no WhatsApp"
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          backgroundColor: 'rgba(59, 130, 246,0.12)',
          border: '1px solid rgba(59, 130, 246,0.3)',
          color: '#3b82f6',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          flexShrink: 0,
          marginLeft: '0.35rem',
        }}
      >
        <MessageSquare size={13} />
      </button>
    </div>
  );
}

function KanbanCardTags({
  tags,
  hasNotes,
}: {
  tags: string[];
  hasNotes: boolean;
}) {
  if (tags.length === 0) return null;
  return (
    <div
      style={{
        display: 'flex',
        gap: '0.25rem',
        flexWrap: 'wrap',
        marginBottom: hasNotes ? '0.35rem' : '0',
      }}
    >
      {tags.slice(0, 3).map((t, idx) => (
        <span
          key={idx}
          style={{
            fontSize: '0.64rem',
            padding: '0.08rem 0.35rem',
            backgroundColor: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '4px',
            color: '#cbd5e1',
          }}
        >
          {t}
        </span>
      ))}
      {tags.length > 3 && (
        <span
          style={{ fontSize: '0.62rem', color: '#9ca3af', alignSelf: 'center' }}
        >
          +{tags.length - 3}
        </span>
      )}
    </div>
  );
}

export function KanbanCard({
  contact,
  stageId,
  stageColor,
  nextStage,
  onDragStart,
  onDragEnd,
  onSelect,
  onOpenChat,
  onQuickAdvance,
}: {
  contact: Contact;
  stageId: string | null;
  stageColor: string;
  nextStage?: { id: string; name: string } | null;
  onDragStart: (e: React.DragEvent, contactId: string) => void;
  onDragEnd: () => void;
  onSelect: (contact: Contact, stageId: string | null) => void;
  onOpenChat: (phone: string) => void;
  onQuickAdvance?: (contactId: string, nextStageId: string) => void;
}) {
  const hasValue = (Number(contact.value) || 0) > 0;
  const hasNotes = !!(contact.notes && contact.notes.trim());
  const statusPill = getFunnelStatusPill(contact);
  const inboundSnippet = contact.crmSummary?.lastInboundText?.trim();

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, contact.id)}
      onDragEnd={onDragEnd}
      onClick={() => onSelect(contact, stageId)}
      className="card-glass kanban-card"
      style={{
        padding: '0.85rem 0.95rem',
        cursor: 'grab',
        borderLeft: `3px solid ${stageColor}`,
        boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
        backgroundColor: 'rgba(255,255,255,0.025)',
        borderRadius: '10px',
        position: 'relative',
      }}
    >
      <KanbanCardHeader contact={contact} onOpenChat={onOpenChat} />
      <KanbanCardStatusPill pill={statusPill} />

      {hasValue && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            padding: '0.15rem 0.45rem',
            backgroundColor: 'rgba(59, 130, 246,0.1)',
            border: '1px solid rgba(59, 130, 246,0.2)',
            borderRadius: '6px',
            color: '#3b82f6',
            fontSize: '0.75rem',
            fontWeight: 700,
            marginBottom: '0.45rem',
            marginLeft: statusPill ? '0.35rem' : '0',
          }}
        >
          💰 {formatCurrency(Number(contact.value))}
        </div>
      )}

      {inboundSnippet && (
        <div
          style={{
            fontSize: '0.7rem',
            color: '#cbd5e1',
            background: 'rgba(255,255,255,0.03)',
            borderLeft: '2px solid rgba(255,255,255,0.15)',
            padding: '0.2rem 0.45rem',
            borderRadius: '3px',
            marginBottom: '0.4rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={inboundSnippet}
        >
          “{inboundSnippet}”
        </div>
      )}

      <KanbanCardTags tags={contact.tags} hasNotes={hasNotes} />

      {hasNotes && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.3rem',
            fontSize: '0.7rem',
            color: '#f59e0b',
            background: 'rgba(245,158,11,0.06)',
            padding: '0.2rem 0.45rem',
            borderRadius: '4px',
            marginTop: '0.25rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          <StickyNote size={11} />
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {contact.notes}
          </span>
        </div>
      )}

      {nextStage && onQuickAdvance && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            marginTop: '0.45rem',
            paddingTop: '0.35rem',
            borderTop: '1px solid rgba(255,255,255,0.04)',
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdvance(contact.id, nextStage.id);
            }}
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.09)',
              color: '#cbd5e1',
              fontSize: '0.67rem',
              padding: '0.18rem 0.5rem',
              borderRadius: '6px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
            }}
            title={`Mover para ${nextStage.name}`}
          >
            <span>Mover p/ {nextStage.name}</span>
            <ArrowRight size={10} />
          </button>
        </div>
      )}
    </div>
  );
}
