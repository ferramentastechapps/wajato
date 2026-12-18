'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, MessageSquare, Smartphone } from 'lucide-react';
import type { ReplyPreviewItem } from '@/lib/analytics';

function ReplyItemCard({ reply }: { reply: ReplyPreviewItem }) {
  return (
    <div
      style={{
        background: 'var(--bg-tertiary)',
        border: '1px solid var(--border)',
        borderRadius: '10px',
        padding: '0.75rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            fontSize: '0.8rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <strong style={{ color: 'var(--text-primary)' }}>
            {reply.contactName || reply.phone}
          </strong>
          {reply.contactName && (
            <span style={{ color: 'var(--text-muted)' }}>· {reply.phone}</span>
          )}
          <span style={{ color: 'var(--text-muted)' }}>
            ·{' '}
            {new Date(reply.repliedAt).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
          {reply.chipName && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                fontSize: '0.72rem',
                padding: '0.1rem 0.45rem',
                borderRadius: '999px',
                background: 'var(--info-glow)',
                color: 'var(--primary)',
                fontWeight: 600,
              }}
            >
              <Smartphone size={11} />
              {reply.chipName}
            </span>
          )}
        </div>

        <Link
          href={`/chat?phone=${reply.phone.replace(/\D/g, '')}`}
          className="btn btn-secondary"
          style={{
            padding: '0.25rem 0.65rem',
            fontSize: '0.72rem',
            minHeight: '28px',
          }}
        >
          Abrir conversa
        </Link>
      </div>

      {reply.text ? (
        <p
          style={{
            fontSize: '0.85rem',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            marginTop: '0.45rem',
            color: 'var(--text-primary)',
          }}
        >
          {reply.text}
        </p>
      ) : (
        <p
          style={{
            fontSize: '0.8rem',
            fontStyle: 'italic',
            color: 'var(--text-muted)',
            marginTop: '0.4rem',
          }}
        >
          Texto da resposta não encontrado no histórico local.
        </p>
      )}
    </div>
  );
}

export function ReplyDetailsAccordion({
  replies,
  label = 'Ver respostas reais',
  initialLimit = 5,
}: {
  replies: ReplyPreviewItem[];
  label?: string;
  initialLimit?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(initialLimit);

  if (replies.length === 0) return null;

  return (
    <div style={{ marginTop: '0.75rem' }}>
      <button
        type="button"
        className="btn btn-secondary"
        style={{
          padding: '0.35rem 0.75rem',
          fontSize: '0.75rem',
          minHeight: '32px',
        }}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <MessageSquare size={14} />
        <span>
          {expanded ? 'Ocultar respostas' : `${label} (${replies.length})`}
        </span>
        <ChevronDown
          size={14}
          style={{
            transform: expanded ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.2s',
          }}
        />
      </button>

      {expanded && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            marginTop: '0.75rem',
          }}
        >
          {replies.slice(0, visibleCount).map((r, idx) => (
            <ReplyItemCard key={`${r.phone}-${r.repliedAt}-${idx}`} reply={r} />
          ))}

          {replies.length > visibleCount && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{
                alignSelf: 'flex-start',
                padding: '0.35rem 0.75rem',
                fontSize: '0.75rem',
                minHeight: '32px',
              }}
              onClick={() => setVisibleCount((prev) => prev + 10)}
            >
              Mostrar mais respostas ({replies.length - visibleCount} restantes)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
