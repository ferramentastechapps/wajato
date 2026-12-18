'use client';

import React from 'react';
import {
  ArrowRight,
  Clock,
  MessageCircleHeart,
  Shuffle,
  Star,
} from 'lucide-react';
import type {
  HookRole,
  HookVariantStatItem,
  SaudacaoSummary,
} from '@/lib/analytics';
import { formatDurationSec, formatPct } from './analytics-types';
import { ReplyDetailsAccordion } from './ReplyDetailsAccordion';

function RoleBadge({ role, label }: { role: HookRole; label: string }) {
  if (role === 'BASE') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.25rem',
          fontSize: '0.73rem',
          fontWeight: 700,
          padding: '0.2rem 0.6rem',
          borderRadius: '999px',
          background: 'rgba(168,85,247,0.16)',
          color: '#a855f7',
          border: '1px solid rgba(168,85,247,0.35)',
        }}
      >
        <Star size={11} />
        Mensagem Curta Principal (Saudação Base)
      </span>
    );
  }
  if (role === 'VARIANT') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.25rem',
          fontSize: '0.73rem',
          fontWeight: 600,
          padding: '0.2rem 0.6rem',
          borderRadius: '999px',
          background: 'var(--info-glow)',
          color: 'var(--primary)',
        }}
      >
        <Shuffle size={11} />
        {label}
      </span>
    );
  }
  return (
    <span
      style={{
        fontSize: '0.73rem',
        padding: '0.2rem 0.6rem',
        borderRadius: '999px',
        background: 'var(--bg-tertiary)',
        color: 'var(--text-muted)',
      }}
    >
      {label}
    </span>
  );
}

export function SaudacaoFunnelCard({ summary }: { summary: SaudacaoSummary }) {
  const hookReadPct =
    summary.totalHooksSent > 0 ? summary.hookRead / summary.totalHooksSent : 0;
  const steps = [
    {
      title: '1. Saudações Enviadas',
      value: summary.totalHooksSent,
      pctText: '100% do topo do funil',
      color: '#a855f7',
    },
    {
      title: '2. Entregues / Lidas',
      value: summary.hookDelivered,
      pctText: `${summary.hookRead} lidas (${formatPct(hookReadPct)})`,
      color: '#3b82f6',
    },
    {
      title: '3. Responderam à Saudação',
      value: summary.hookReplies,
      pctText: `${formatPct(summary.hookReplyRate)} responderam`,
      color: '#10b981',
    },
    {
      title: '4. Responderam o Template Principal',
      value: summary.mainRepliesAfterHook,
      pctText: `${formatPct(summary.mainAfterHookReplyRate)} dos que avançaram (${formatPct(summary.fullFunnelConversionRate)} total)`,
      color: '#f59e0b',
    },
  ];

  return (
    <div
      className="card-glass"
      style={{ padding: '1.5rem', marginBottom: '1.5rem' }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.25rem',
        }}
      >
        <div>
          <h3
            style={{
              fontSize: '1.125rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <MessageCircleHeart size={18} style={{ color: '#a855f7' }} />
            Funil Completo — Mensagem Curta Principal (Saudação Base)
          </h3>
          <p
            style={{
              fontSize: '0.8rem',
              color: 'var(--text-muted)',
              marginTop: '0.25rem',
            }}
          >
            Acompanha desde o disparo da saudação inicial até a resposta no
            template principal (conversão de ponta a ponta).
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.8rem',
            color: 'var(--text-secondary)',
            padding: '0.4rem 0.75rem',
            borderRadius: '999px',
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border)',
          }}
        >
          <Clock size={14} style={{ color: '#a855f7' }} />
          <span>
            Tempo de resposta: mediana{' '}
            <strong>{formatDurationSec(summary.medianHookResponseSec)}</strong>{' '}
            · média{' '}
            <strong>{formatDurationSec(summary.avgHookResponseSec)}</strong>
          </span>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
          gap: '0.9rem',
          marginBottom: '1.25rem',
        }}
      >
        {steps.map((step, idx) => (
          <div
            key={step.title}
            style={{
              padding: '1rem',
              borderRadius: '12px',
              background: 'var(--bg-tertiary)',
              border: '1px solid var(--border)',
              borderTop: `3px solid ${step.color}`,
            }}
          >
            <div
              style={{
                fontSize: '0.76rem',
                color: 'var(--text-secondary)',
                marginBottom: '0.35rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>{step.title}</span>
              {idx < steps.length - 1 && (
                <ArrowRight size={13} style={{ color: 'var(--text-muted)' }} />
              )}
            </div>
            <div
              style={{
                fontSize: '1.6rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
              }}
            >
              {step.value.toLocaleString('pt-BR')}
            </div>
            <div
              style={{
                fontSize: '0.75rem',
                color: step.color,
                fontWeight: 600,
                marginTop: '0.2rem',
              }}
            >
              {step.pctText}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '0.9rem',
        }}
      >
        <div
          style={{
            padding: '0.9rem 1rem',
            borderRadius: '12px',
            background: 'rgba(168,85,247,0.08)',
            border: '1px solid rgba(168,85,247,0.22)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div
              style={{ fontSize: '0.76rem', color: '#a855f7', fontWeight: 700 }}
            >
              Saudação Base (Principal)
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'var(--text-secondary)',
                marginTop: '0.15rem',
              }}
            >
              {summary.baseStats.replies} respostas em {summary.baseStats.sent}{' '}
              envios
            </div>
          </div>
          <div
            style={{ fontSize: '1.35rem', fontWeight: 700, color: '#a855f7' }}
          >
            {formatPct(summary.baseStats.replyRate)}
          </div>
        </div>

        <div
          style={{
            padding: '0.9rem 1rem',
            borderRadius: '12px',
            background: 'rgba(59,130,246,0.08)',
            border: '1px solid rgba(59,130,246,0.22)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div
              style={{ fontSize: '0.76rem', color: '#3b82f6', fontWeight: 700 }}
            >
              Variações de Saudação (Rotação)
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'var(--text-secondary)',
                marginTop: '0.15rem',
              }}
            >
              {summary.variantsStats.replies} respostas em{' '}
              {summary.variantsStats.sent} envios
            </div>
          </div>
          <div
            style={{ fontSize: '1.35rem', fontWeight: 700, color: '#3b82f6' }}
          >
            {formatPct(summary.variantsStats.replyRate)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function HookVariantCard({
  item,
  rank,
  maxHookReplyRate,
}: {
  item: HookVariantStatItem;
  rank: number;
  maxHookReplyRate: number;
}) {
  const barPct = Math.min((item.hookReplyRate / maxHookReplyRate) * 100, 100);
  const isChampion = rank === 1 && item.hookReplies > 0 && item.sent >= 3;

  return (
    <div className="card-glass" style={{ padding: '1.25rem 1.4rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1rem',
          flexWrap: 'wrap',
          marginBottom: '0.65rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              padding: '0.15rem 0.5rem',
              borderRadius: '999px',
              background: 'var(--bg-tertiary)',
              color: 'var(--text-secondary)',
            }}
          >
            #{rank}
          </span>
          <RoleBadge role={item.role} label={item.optionLabel} />
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Template:{' '}
            <strong style={{ color: 'var(--text-secondary)' }}>
              {item.templateName}
            </strong>
          </span>
          {isChampion && (
            <span className="badge badge-success">
              🏆 Saudação com Mais Respostas
            </span>
          )}
        </div>

        <div style={{ textAlign: 'right' }}>
          <span
            style={{ fontSize: '1.35rem', fontWeight: 700, color: '#a855f7' }}
          >
            {formatPct(item.hookReplyRate)}
          </span>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Taxa de resposta na saudação
          </div>
        </div>
      </div>

      <div
        style={{
          padding: '0.85rem 1rem',
          borderRadius: '10px',
          background: 'var(--bg-primary)',
          border: '1px solid var(--border)',
          fontSize: '0.9rem',
          color: 'var(--text-primary)',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          marginBottom: '0.8rem',
        }}
      >
        {item.hookText}
      </div>

      <div
        className="progress-container"
        style={{ height: '6px', marginBottom: '0.85rem' }}
      >
        <div
          className="progress-bar"
          style={{ width: `${barPct}%`, backgroundColor: '#a855f7' }}
        />
      </div>

      <div
        style={{
          display: 'flex',
          gap: '1.25rem',
          flexWrap: 'wrap',
          fontSize: '0.8rem',
          color: 'var(--text-secondary)',
        }}
      >
        <span>
          Enviadas:{' '}
          <strong style={{ color: 'var(--text-primary)' }}>{item.sent}</strong>
        </span>
        <span>
          Entregues:{' '}
          <strong style={{ color: 'var(--text-primary)' }}>
            {item.delivered}
          </strong>
        </span>
        <span>
          Lidas:{' '}
          <strong style={{ color: 'var(--text-primary)' }}>{item.read}</strong>{' '}
          ({formatPct(item.readRate)})
        </span>
        <span>
          Responderam saudação:{' '}
          <strong style={{ color: '#a855f7' }}>{item.hookReplies}</strong>
        </span>
        <span>
          Responderam template final:{' '}
          <strong style={{ color: 'var(--success)' }}>
            {item.mainRepliesAfterHook}
          </strong>{' '}
          ({formatPct(item.fullFunnelRate)} ponta-a-ponta)
        </span>
        <span>
          Tempo médio:{' '}
          <strong style={{ color: 'var(--text-primary)' }}>
            {formatDurationSec(item.avgResponseSec)}
          </strong>
        </span>
        <span>
          Opt-outs:{' '}
          <strong
            style={{
              color:
                item.optOuts > 0 ? 'var(--warning)' : 'var(--text-primary)',
            }}
          >
            {item.optOuts} ({formatPct(item.optOutRate, 1)})
          </strong>
        </span>
      </div>

      <ReplyDetailsAccordion
        replies={item.replyDetails}
        label="Ver o que os contatos responderam"
      />
    </div>
  );
}
