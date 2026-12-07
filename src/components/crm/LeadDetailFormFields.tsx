'use client';

import React, { useState } from 'react';
import { StickyNote, X } from 'lucide-react';
import type { Stage } from './crm-types';

const LABEL_STYLE: React.CSSProperties = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: 600,
  color: '#9ca3af',
  textTransform: 'uppercase',
  marginBottom: '0.4rem',
  letterSpacing: '0.5px',
};

function TagsEditorField({
  editTags,
  onTagsChange,
}: {
  editTags: string[];
  onTagsChange: (tags: string[]) => void;
}) {
  const [newTagInput, setNewTagInput] = useState('');

  const handleAddTag = () => {
    const val = newTagInput.trim();
    if (val && !editTags.includes(val)) {
      onTagsChange([...editTags, val]);
      setNewTagInput('');
    }
  };

  return (
    <div>
      <label style={LABEL_STYLE}>Tags / Etiquetas</label>
      <div
        style={{
          display: 'flex',
          gap: '0.35rem',
          flexWrap: 'wrap',
          marginBottom: '0.5rem',
        }}
      >
        {editTags.map((t) => (
          <span
            key={t}
            style={{
              fontSize: '0.72rem',
              padding: '0.2rem 0.5rem',
              backgroundColor: 'rgba(59,130,246,0.12)',
              border: '1px solid rgba(59,130,246,0.25)',
              borderRadius: '6px',
              color: '#60a5fa',
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            {t}
            <X
              size={12}
              style={{ cursor: 'pointer' }}
              onClick={() => onTagsChange(editTags.filter((x) => x !== t))}
            />
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '0.4rem' }}>
        <input
          type="text"
          placeholder="Adicionar tag..."
          className="input-control"
          style={{ flex: 1, fontSize: '0.8rem' }}
          value={newTagInput}
          onChange={(e) => setNewTagInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddTag();
            }
          }}
        />
        <button
          type="button"
          onClick={handleAddTag}
          className="btn btn-secondary"
          style={{ padding: '0.4rem 0.8rem', fontSize: '0.78rem' }}
        >
          + Tag
        </button>
      </div>
    </div>
  );
}

export function LeadDetailFormFields({
  stages,
  stageId,
  onStageChange,
  editValue,
  onValueChange,
  editName,
  onNameChange,
  editPhone,
  onPhoneChange,
  editTags,
  onTagsChange,
  editNotes,
  onNotesChange,
}: {
  stages: Stage[];
  stageId: string | null;
  onStageChange: (id: string | null) => void;
  editValue: number | '';
  onValueChange: (val: number | '') => void;
  editName: string;
  onNameChange: (val: string) => void;
  editPhone: string;
  onPhoneChange: (val: string) => void;
  editTags: string[];
  onTagsChange: (tags: string[]) => void;
  editNotes: string;
  onNotesChange: (val: string) => void;
}) {
  return (
    <>
      <div>
        <label style={LABEL_STYLE}>Etapa no Funil Comercial</label>
        <select
          className="input-control"
          style={{ width: '100%', padding: '0.6rem' }}
          value={stageId || ''}
          onChange={(e) => onStageChange(e.target.value || null)}
        >
          <option value="">📥 Sem Estágio (Inbox)</option>
          {stages.map((st) => (
            <option key={st.id} value={st.id}>
              ● {st.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label style={LABEL_STYLE}>Valor da Negociação (R$)</label>
        <div style={{ position: 'relative' }}>
          <span
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#3b82f6',
              fontWeight: 700,
              fontSize: '0.88rem',
            }}
          >
            R$
          </span>
          <input
            type="number"
            step="any"
            placeholder="0,00"
            className="input-control"
            style={{ paddingLeft: '2.5rem', width: '100%' }}
            value={editValue}
            onChange={(e) =>
              onValueChange(
                e.target.value === '' ? '' : parseFloat(e.target.value)
              )
            }
          />
        </div>
      </div>

      <div>
        <label style={LABEL_STYLE}>Nome Completo</label>
        <input
          type="text"
          className="input-control"
          style={{ width: '100%' }}
          value={editName}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Nome do cliente ou empresa"
        />
      </div>

      <div>
        <label style={LABEL_STYLE}>Telefone / WhatsApp</label>
        <input
          type="text"
          className="input-control"
          style={{ width: '100%', fontFamily: 'monospace' }}
          value={editPhone}
          onChange={(e) => onPhoneChange(e.target.value)}
          placeholder="Ex: 5516982099178"
          required
        />
      </div>

      <TagsEditorField editTags={editTags} onTagsChange={onTagsChange} />

      <div>
        <label
          style={{
            ...LABEL_STYLE,
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          <StickyNote size={14} color="#f59e0b" />
          Anotações Internas (Equipe)
        </label>
        <textarea
          className="input-control"
          style={{
            width: '100%',
            minHeight: '110px',
            fontSize: '0.84rem',
            lineHeight: '1.4',
          }}
          value={editNotes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Registre pontos da negociação, preferências do cliente, propostas enviadas ou combinados..."
        />
      </div>
    </>
  );
}
