'use client';

import React, { useRef, useState } from 'react';
import { Tag, X } from 'lucide-react';
import { hashColor, initials } from './contacts-types';

export function ContactAvatar({
  name,
  size = 32,
}: {
  name: string | null | undefined;
  size?: number;
}) {
  const color = hashColor(name || '?');
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: `${color}20`,
        border: `1.5px solid ${color}50`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        fontSize: size * 0.35,
        fontWeight: 700,
        color,
        userSelect: 'none',
        letterSpacing: '-0.02em',
      }}
    >
      {initials(name)}
    </div>
  );
}

export function TagBadge({ tag }: { tag: string }) {
  const color = hashColor(tag);
  return (
    <span
      style={{
        fontSize: '0.7rem',
        padding: '0.15rem 0.5rem',
        backgroundColor: `${color}15`,
        border: `1px solid ${color}35`,
        borderRadius: '999px',
        color,
        fontWeight: 500,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        whiteSpace: 'nowrap',
      }}
    >
      <Tag size={9} />
      {tag}
    </span>
  );
}

export function TagsInput({
  value,
  onChange,
  placeholder,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const addTags = (raw: string) => {
    const parts = raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const seen = new Set(value.map((t) => t.toLowerCase()));
    const merged = [...value];
    for (const p of parts) {
      if (!seen.has(p.toLowerCase())) {
        seen.add(p.toLowerCase());
        merged.push(p);
      }
    }
    onChange(merged);
  };

  const commitDraft = () => {
    if (draft.trim()) addTags(draft);
    setDraft('');
  };

  return (
    <div
      className="input-control"
      onClick={() => inputRef.current?.focus()}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.35rem',
        alignItems: 'center',
        padding: '0.45rem 0.6rem',
        height: 'auto',
        minHeight: '2.75rem',
        cursor: 'text',
        ...(focused
          ? {
              borderColor: 'var(--primary)',
              boxShadow: '0 0 0 2px var(--primary-glow)',
            }
          : {}),
      }}
    >
      {value.map((tag, i) => {
        const color = hashColor(tag);
        return (
          <span
            key={`${tag}-${i}`}
            style={{
              fontSize: '0.75rem',
              padding: '0.2rem 0.35rem 0.2rem 0.55rem',
              backgroundColor: `${color}15`,
              border: `1px solid ${color}35`,
              borderRadius: '999px',
              color,
              fontWeight: 500,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              whiteSpace: 'nowrap',
            }}
          >
            {tag}
            <button
              type="button"
              aria-label={`Remover tag ${tag}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange(value.filter((_, idx) => idx !== i));
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '15px',
                height: '15px',
                borderRadius: '999px',
                border: 'none',
                background: 'transparent',
                color,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              <X size={11} />
            </button>
          </span>
        );
      })}
      <input
        ref={inputRef}
        type="text"
        value={draft}
        placeholder={
          value.length === 0 ? placeholder || 'Digite e pressione Enter' : ''
        }
        onChange={(e) => {
          if (e.target.value.includes(',')) {
            addTags(e.target.value);
            setDraft('');
          } else {
            setDraft(e.target.value);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitDraft();
          } else if (
            e.key === 'Backspace' &&
            draft === '' &&
            value.length > 0
          ) {
            onChange(value.slice(0, -1));
          }
        }}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text');
          if (text.includes(',')) {
            e.preventDefault();
            addTags(text);
            setDraft('');
          }
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          commitDraft();
          setFocused(false);
        }}
        style={{
          flex: 1,
          minWidth: '110px',
          background: 'transparent',
          border: 'none',
          outline: 'none',
          color: 'var(--text-primary)',
          fontSize: '0.875rem',
          padding: '0.15rem 0.1rem',
        }}
      />
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div
      onClick={onChange}
      style={{
        width: 40,
        height: 22,
        borderRadius: 999,
        background: checked ? '#ef4444' : 'rgba(255,255,255,0.1)',
        border: checked ? '1px solid #ef4444' : '1px solid var(--border)',
        position: 'relative',
        cursor: 'pointer',
        transition: 'all 0.25s',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          width: 16,
          height: 16,
          borderRadius: '50%',
          background: 'white',
          position: 'absolute',
          top: 2,
          left: checked ? 20 : 2,
          transition: 'left 0.25s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
        }}
      />
    </div>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel = 'Confirmar',
  danger = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div
        className="modal-content"
        style={{ maxWidth: 400 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3
            className="modal-title"
            style={{ color: danger ? '#ef4444' : undefined }}
          >
            {title}
          </h3>
          <X className="modal-close" onClick={onCancel} />
        </div>
        <div className="modal-body">
          <p style={{ color: '#9ca3af', fontSize: '0.9rem', lineHeight: 1.6 }}>
            {message}
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button
            className={danger ? 'btn btn-danger' : 'btn btn-primary'}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
