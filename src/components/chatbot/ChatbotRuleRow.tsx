'use client';

import React from 'react';
import { Edit, Trash2 } from 'lucide-react';
import type { ChatbotRule } from './chatbot-types';

const ACTION_COLORS: Record<
  string,
  { bg: string; text: string; label: string }
> = {
  REPLY: {
    bg: 'rgba(59, 130, 246,0.12)',
    text: '#3b82f6',
    label: 'Responder',
  },
  TAG_AND_REPLY: {
    bg: 'rgba(59, 130, 246,0.12)',
    text: '#60a5fa',
    label: 'Tag + Reply',
  },
  OPTOUT_AND_REPLY: {
    bg: 'rgba(239,68,68,0.12)',
    text: '#f87171',
    label: 'Opt-out',
  },
  TAG_ONLY: {
    bg: 'rgba(167,139,250,0.12)',
    text: '#c084fc',
    label: 'Só Tag',
  },
};

const MATCH_LABELS: Record<string, string> = {
  EXACT: 'Exato',
  CONTAINS: 'Contém',
  STARTS_WITH: 'Inicia',
  REGEX: 'Regex',
};

const MATCH_STYLES: Record<string, { bg: string; color: string }> = {
  REGEX: { bg: 'rgba(251,146,60,0.1)', color: '#fb923c' },
  EXACT: { bg: 'rgba(255,255,255,0.05)', color: '#d1d5db' },
};

const DEFAULT_MATCH_STYLE = { bg: 'rgba(167,139,250,0.1)', color: '#c084fc' };

function RuleResponseTagsCell({ rule }: { rule: ChatbotRule }) {
  const tags = rule.autoTags || [];
  return (
    <td
      style={{
        padding: '0.75rem 1rem',
        fontSize: '0.82rem',
        color: '#d1d5db',
        maxWidth: '220px',
      }}
    >
      {rule.action === 'TAG_ONLY' ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
          {tags.map((t) => (
            <span
              key={t}
              style={{
                padding: '0.1rem 0.4rem',
                borderRadius: '10px',
                fontSize: '0.68rem',
                backgroundColor: 'rgba(167,139,250,0.12)',
                color: '#c084fc',
              }}
            >
              🏷 {t}
            </span>
          ))}
        </div>
      ) : (
        <>
          <div
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {rule.response || <span style={{ color: '#6b7280' }}>—</span>}
          </div>
          {tags.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.2rem',
                marginTop: '0.3rem',
              }}
            >
              {tags.map((t) => (
                <span
                  key={t}
                  style={{
                    padding: '0.1rem 0.35rem',
                    borderRadius: '10px',
                    fontSize: '0.65rem',
                    backgroundColor: 'rgba(167,139,250,0.1)',
                    color: '#c084fc',
                  }}
                >
                  🏷 {t}
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </td>
  );
}

function RuleRowActionsCell({
  rule,
  onEdit,
  onDelete,
  onToggleActive,
}: {
  rule: ChatbotRule;
  onEdit: (rule: ChatbotRule) => void;
  onDelete: (id: string) => void;
  onToggleActive: (rule: ChatbotRule) => void;
}) {
  return (
    <>
      <td
        style={{
          padding: '0.75rem 0.5rem',
          fontSize: '0.75rem',
          color: '#9ca3af',
        }}
      >
        {rule.category ? (
          <span
            style={{
              padding: '0.15rem 0.45rem',
              borderRadius: '20px',
              backgroundColor: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            {rule.category}
          </span>
        ) : (
          <span style={{ color: '#4b5563' }}>—</span>
        )}
      </td>
      <td style={{ padding: '0.75rem 0.5rem' }}>
        <button
          onClick={() => onToggleActive(rule)}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: rule.isActive ? 'var(--primary)' : '#6b7280',
            padding: 0,
            fontSize: '0.75rem',
            fontWeight: 600,
          }}
        >
          {rule.isActive ? '✅ Ativo' : '⏸ Pausado'}
        </button>
      </td>
      <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
        <div
          style={{
            display: 'flex',
            gap: '0.75rem',
            justifyContent: 'flex-end',
          }}
        >
          <button
            onClick={() => onEdit(rule)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#9ca3af',
            }}
          >
            <Edit size={15} />
          </button>
          <button
            onClick={() => onDelete(rule.id)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#ef4444',
            }}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </td>
    </>
  );
}

export function ChatbotRuleRow({
  rule,
  onEdit,
  onDelete,
  onToggleActive,
}: {
  rule: ChatbotRule;
  onEdit: (rule: ChatbotRule) => void;
  onDelete: (id: string) => void;
  onToggleActive: (rule: ChatbotRule) => void;
}) {
  const ac = ACTION_COLORS[rule.action || 'REPLY'] || ACTION_COLORS.REPLY;
  const ms = MATCH_STYLES[rule.matchType] || DEFAULT_MATCH_STYLE;
  return (
    <tr
      style={{
        borderBottom: '1px solid var(--border)',
        opacity: rule.isActive ? 1 : 0.5,
      }}
    >
      <td
        style={{
          padding: '0.75rem 0.5rem',
          fontSize: '0.8rem',
          color: '#6b7280',
          textAlign: 'center',
          fontWeight: 700,
        }}
      >
        {rule.priority ?? 0}
      </td>
      <td
        style={{
          padding: '0.75rem 1rem',
          fontSize: '0.9rem',
          fontWeight: 600,
        }}
      >
        <code
          style={{
            backgroundColor: 'rgba(255,255,255,0.05)',
            padding: '0.15rem 0.4rem',
            borderRadius: '4px',
            fontSize: '0.82rem',
          }}
        >
          {rule.trigger}
        </code>
      </td>
      <td style={{ padding: '0.75rem 0.5rem' }}>
        <span
          style={{
            padding: '0.15rem 0.45rem',
            borderRadius: '20px',
            fontSize: '0.68rem',
            fontWeight: 600,
            backgroundColor: ms.bg,
            color: ms.color,
          }}
        >
          {MATCH_LABELS[rule.matchType] || rule.matchType}
        </span>
      </td>
      <td style={{ padding: '0.75rem 0.5rem' }}>
        <span
          style={{
            padding: '0.15rem 0.5rem',
            borderRadius: '20px',
            fontSize: '0.68rem',
            fontWeight: 600,
            backgroundColor: ac.bg,
            color: ac.text,
          }}
        >
          {ac.label}
        </span>
      </td>
      <RuleResponseTagsCell rule={rule} />
      <RuleRowActionsCell
        rule={rule}
        onEdit={onEdit}
        onDelete={onDelete}
        onToggleActive={onToggleActive}
      />
    </tr>
  );
}
