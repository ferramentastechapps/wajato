'use client';

import React, { useState } from 'react';

export function RuleMatchAndActionFields({
  ruleMatchType,
  onMatchTypeChange,
  ruleAction,
  onActionChange,
  ruleAutoTags,
  onAutoTagsChange,
}: {
  ruleMatchType: 'EXACT' | 'CONTAINS' | 'STARTS_WITH' | 'REGEX';
  onMatchTypeChange: (
    val: 'EXACT' | 'CONTAINS' | 'STARTS_WITH' | 'REGEX'
  ) => void;
  ruleAction: 'REPLY' | 'TAG_AND_REPLY' | 'OPTOUT_AND_REPLY' | 'TAG_ONLY';
  onActionChange: (
    val: 'REPLY' | 'TAG_AND_REPLY' | 'OPTOUT_AND_REPLY' | 'TAG_ONLY'
  ) => void;
  ruleAutoTags: string[];
  onAutoTagsChange: (tags: string[]) => void;
}) {
  const [ruleTagInput, setRuleTagInput] = useState('');

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const tag = ruleTagInput.trim().toLowerCase().replace(/\s+/g, '-');
      if (tag && !ruleAutoTags.includes(tag)) {
        onAutoTagsChange([...ruleAutoTags, tag]);
      }
      setRuleTagInput('');
    }
  };

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
          Tipo de Correspondência:
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          {(
            [
              ['EXACT', 'Igual a'],
              ['CONTAINS', 'Contém'],
              ['STARTS_WITH', 'Inicia com'],
              ['REGEX', 'Regex'],
            ] as const
          ).map(([val, label]) => (
            <label
              key={val}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.82rem',
                cursor: 'pointer',
                padding: '0.3rem 0.7rem',
                borderRadius: '20px',
                border: `1px solid ${ruleMatchType === val ? 'var(--primary)' : 'var(--border)'}`,
                backgroundColor:
                  ruleMatchType === val
                    ? 'rgba(59, 130, 246,0.08)'
                    : 'transparent',
                transition: 'all 0.15s',
              }}
            >
              <input
                type="radio"
                name="matchType"
                value={val}
                checked={ruleMatchType === val}
                onChange={() => onMatchTypeChange(val)}
                style={{ display: 'none' }}
              />
              {label}
            </label>
          ))}
        </div>
        {ruleMatchType === 'REGEX' && (
          <p style={{ fontSize: '0.72rem', color: '#6b7280', margin: 0 }}>
            Use expressões regulares JavaScript. Ex:{' '}
            <code
              style={{
                backgroundColor: 'rgba(255,255,255,0.05)',
                padding: '0.1rem 0.3rem',
              }}
            >
              ^(oi|olá|bom dia)
            </code>
          </p>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
          Ação ao Disparar:
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          {(
            [
              ['REPLY', 'Responder', '#3b82f6'],
              ['TAG_AND_REPLY', 'Etiquetar + Responder', '#60a5fa'],
              ['OPTOUT_AND_REPLY', 'Opt-out + Responder', '#f87171'],
              ['TAG_ONLY', 'Só Etiquetar', '#c084fc'],
            ] as const
          ).map(([val, label, color]) => (
            <label
              key={val}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.82rem',
                cursor: 'pointer',
                padding: '0.3rem 0.75rem',
                borderRadius: '20px',
                border: `1px solid ${ruleAction === val ? color : 'var(--border)'}`,
                backgroundColor:
                  ruleAction === val ? `${color}15` : 'transparent',
                color: ruleAction === val ? color : undefined,
                transition: 'all 0.15s',
              }}
            >
              <input
                type="radio"
                name="ruleAction"
                value={val}
                checked={ruleAction === val}
                onChange={() => onActionChange(val)}
                style={{ display: 'none' }}
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      {(ruleAction === 'TAG_AND_REPLY' || ruleAction === 'TAG_ONLY') && (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}
        >
          <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
            Etiquetas Automáticas:{' '}
            <span style={{ color: '#6b7280' }}>
              (pressione Enter ou vírgula para adicionar)
            </span>
          </label>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.4rem',
              padding: '0.5rem',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              minHeight: '42px',
              alignItems: 'center',
            }}
          >
            {ruleAutoTags.map((tag) => (
              <span
                key={tag}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  padding: '0.15rem 0.5rem',
                  borderRadius: '20px',
                  backgroundColor: 'rgba(167,139,250,0.12)',
                  color: '#c084fc',
                  fontSize: '0.8rem',
                }}
              >
                {tag}
                <button
                  type="button"
                  onClick={() =>
                    onAutoTagsChange(ruleAutoTags.filter((t) => t !== tag))
                  }
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#c084fc',
                    padding: '0',
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              </span>
            ))}
            <input
              type="text"
              value={ruleTagInput}
              onChange={(e) => setRuleTagInput(e.target.value)}
              onKeyDown={handleAddTag}
              placeholder={
                ruleAutoTags.length === 0 ? 'interessado, vip, premium...' : ''
              }
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                color: '#fff',
                fontSize: '0.82rem',
                flexGrow: 1,
                minWidth: '120px',
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
