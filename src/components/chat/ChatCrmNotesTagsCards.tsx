'use client';

import React from 'react';
import { Columns, StickyNote, Tag, X } from 'lucide-react';
import type { CrmContactData } from './chat-types';

export function ChatCrmNotesTagsCards({
  crmData,
  savingCrm,
  notesDraft,
  onNotesDraftChange,
  newTagInput,
  onNewTagInputChange,
  onSaveNotes,
  onAddTag,
  onRemoveTag,
  onToggleOptOut,
  onOpenKanban,
}: {
  crmData: CrmContactData | null;
  savingCrm: boolean;
  notesDraft: string;
  onNotesDraftChange: (v: string) => void;
  newTagInput: string;
  onNewTagInputChange: (v: string) => void;
  onSaveNotes: () => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  onToggleOptOut: () => void;
  onOpenKanban: () => void;
}) {
  return (
    <>
      <div
        style={{
          background: 'rgba(255,255,255,0.03)',
          padding: '0.85rem',
          borderRadius: 10,
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.7rem',
            color: '#9ca3af',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 6,
          }}
        >
          <Tag size={13} />
          Tags do Contato
        </label>
        <div
          style={{
            display: 'flex',
            gap: '0.3rem',
            flexWrap: 'wrap',
            marginBottom: '0.5rem',
          }}
        >
          {(crmData?.tags || []).map((t) => (
            <span
              key={t}
              style={{
                fontSize: '0.7rem',
                padding: '0.15rem 0.45rem',
                backgroundColor: 'rgba(59,130,246,0.15)',
                border: '1px solid rgba(59,130,246,0.25)',
                borderRadius: 5,
                color: '#93c5fd',
                display: 'flex',
                alignItems: 'center',
                gap: 3,
              }}
            >
              {t}
              <X
                size={11}
                style={{ cursor: 'pointer' }}
                onClick={() => onRemoveTag(t)}
              />
            </span>
          ))}
          {(crmData?.tags || []).length === 0 && (
            <span
              style={{
                fontSize: '0.72rem',
                color: 'rgba(255,255,255,0.3)',
                fontStyle: 'italic',
              }}
            >
              Nenhuma tag.
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <input
            type="text"
            placeholder="Nova tag..."
            value={newTagInput}
            onChange={(e) => onNewTagInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAddTag();
              }
            }}
            style={{
              flex: 1,
              padding: '0.4rem 0.6rem',
              borderRadius: 6,
              background: '#26282D',
              border: '1px solid rgba(255,255,255,0.08)',
              color: 'white',
              fontSize: '0.78rem',
              outline: 'none',
            }}
          />
          <button
            type="button"
            onClick={onAddTag}
            style={{
              padding: '0.4rem 0.65rem',
              borderRadius: 6,
              background: 'rgba(255,255,255,0.08)',
              color: 'white',
              fontSize: '0.74rem',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            + Tag
          </button>
        </div>
      </div>

      <div
        style={{
          background: 'rgba(255,255,255,0.03)',
          padding: '0.85rem',
          borderRadius: 10,
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.7rem',
            color: '#f59e0b',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 6,
          }}
        >
          <StickyNote size={13} />
          Anotações Internas da Equipe
        </label>
        <textarea
          placeholder="Observações do atendimento, preferências, combinados..."
          value={notesDraft}
          onChange={(e) => onNotesDraftChange(e.target.value)}
          style={{
            width: '100%',
            minHeight: '80px',
            padding: '0.5rem',
            borderRadius: 8,
            background: '#26282D',
            border: '1px solid rgba(255,255,255,0.08)',
            color: 'white',
            fontSize: '0.78rem',
            outline: 'none',
            lineHeight: 1.4,
            resize: 'vertical',
          }}
        />
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            marginTop: '0.45rem',
          }}
        >
          <button
            type="button"
            disabled={savingCrm}
            onClick={onSaveNotes}
            style={{
              padding: '0.35rem 0.75rem',
              borderRadius: 6,
              background: 'rgba(245,158,11,0.2)',
              border: '1px solid rgba(245,158,11,0.4)',
              color: '#fbbf24',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Salvar Anotação
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <button
          type="button"
          onClick={onOpenKanban}
          style={{
            width: '100%',
            padding: '0.55rem',
            borderRadius: 8,
            background: 'rgba(59,130,246,0.1)',
            border: '1px solid rgba(59,130,246,0.25)',
            color: '#60a5fa',
            fontSize: '0.78rem',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <Columns size={14} />
          Visualizar no Funil Kanban
        </button>

        <button
          type="button"
          onClick={onToggleOptOut}
          style={{
            width: '100%',
            padding: '0.55rem',
            borderRadius: 8,
            background: crmData?.optOut
              ? 'rgba(239,68,68,0.15)'
              : 'rgba(255,255,255,0.04)',
            border: crmData?.optOut
              ? '1px solid rgba(239,68,68,0.3)'
              : '1px solid rgba(255,255,255,0.06)',
            color: crmData?.optOut ? '#f87171' : 'rgba(255,255,255,0.5)',
            fontSize: '0.76rem',
            fontWeight: 500,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          {crmData?.optOut
            ? '🚫 Contato em Opt-Out (Ativado)'
            : 'Marcar como Opt-Out'}
        </button>
      </div>
    </>
  );
}
