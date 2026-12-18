'use client';

import React from 'react';
import { ChevronDown, MessageSquare, Sparkles } from 'lucide-react';
import type {
  TemplateAnalyticsItem,
  VariantStatWithReplies,
} from '@/lib/analytics';
import { formatDurationSec, formatPct } from './analytics-types';
import { ReplyDetailsAccordion } from './ReplyDetailsAccordion';

function VariantRowCard({
  variant,
  isChampion,
}: {
  variant: VariantStatWithReplies;
  isChampion: boolean;
}) {
  return (
    <div
      style={{
        padding: '1rem',
        borderRadius: '12px',
        background: 'var(--bg-primary)',
        border: '1px solid var(--border)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            fontSize: '0.85rem',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            flex: 1,
            minWidth: '220px',
            color: variant.legacy ? 'var(--text-muted)' : 'var(--text-primary)',
            fontStyle: variant.legacy ? 'italic' : 'normal',
          }}
        >
          {variant.variantText}
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: '0.35rem',
          }}
        >
          {isChampion && (
            <span className="badge badge-success">🏆 Variação Campeã</span>
          )}
          <span
            style={{
              fontSize: '1.05rem',
              fontWeight: 700,
              color: 'var(--primary)',
            }}
          >
            {formatPct(variant.replyRate)} resp.
          </span>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          gap: '1.15rem',
          flexWrap: 'wrap',
          marginTop: '0.65rem',
          fontSize: '0.78rem',
          color: 'var(--text-secondary)',
        }}
      >
        <span>
          Enviadas: <strong>{variant.sent}</strong>
        </span>
        <span>
          Entregues: <strong>{variant.delivered}</strong>
        </span>
        <span>
          Lidas: <strong>{variant.read}</strong> ({formatPct(variant.readRate)})
        </span>
        <span>
          Respostas:{' '}
          <strong style={{ color: 'var(--primary)' }}>{variant.replies}</strong>
        </span>
        <span>
          Tempo médio:{' '}
          <strong>{formatDurationSec(variant.avgResponseSec)}</strong>
        </span>
      </div>

      <ReplyDetailsAccordion
        replies={variant.replyDetails}
        label="Ver respostas recebidas"
      />
    </div>
  );
}

function buildTemplateKpiGrid(tmpl: TemplateAnalyticsItem) {
  return [
    { label: 'Contatos Alcançados', val: tmpl.contactsReached },
    {
      label: 'Entregues',
      val: `${tmpl.delivered} (${formatPct(tmpl.deliveryRate)})`,
    },
    { label: 'Lidas', val: `${tmpl.read} (${formatPct(tmpl.readRate)})` },
    {
      label: 'Resp. Saudação',
      val:
        tmpl.hookSent > 0
          ? `${tmpl.hookReplies}/${tmpl.hookSent} (${formatPct(tmpl.hookReplyRate)})`
          : '—',
    },
    {
      label: 'Resp. Principal',
      val: `${tmpl.mainReplies}/${tmpl.mainSent} (${formatPct(tmpl.mainReplyRate)})`,
    },
    {
      label: 'Total Respostas',
      val: `${tmpl.totalReplies} (${tmpl.fullFunnelReplies} ambas)`,
    },
    {
      label: 'Opt-outs / Falhas',
      val: `${tmpl.optOuts} (${formatPct(tmpl.optOutRate, 2)}) / ${tmpl.failed}`,
    },
    { label: 'Tempo Médio Resp.', val: formatDurationSec(tmpl.avgResponseSec) },
  ];
}

export function TemplateAnalyticsCard({
  tmpl,
  rank,
  maxReplyRate,
  isExpanded,
  onToggleExpand,
}: {
  tmpl: TemplateAnalyticsItem;
  rank: number;
  maxReplyRate: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
}) {
  const barPct = Math.min((tmpl.totalReplyRate / maxReplyRate) * 100, 100);
  const kpis = buildTemplateKpiGrid(tmpl);

  return (
    <div className="card-glass" style={{ padding: '1.5rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '0.9rem',
        }}
      >
        <div>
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
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '0.15rem 0.5rem',
                borderRadius: '999px',
                background: 'var(--bg-tertiary)',
                color: 'var(--text-secondary)',
              }}
            >
              #{rank}
            </span>
            <h3 style={{ fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              {tmpl.templateName}
            </h3>
            {rank === 1 && tmpl.totalReplies > 0 && (
              <span className="badge badge-success">🏆 Melhor Template</span>
            )}
            {tmpl.enableHook ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.15rem 0.55rem',
                  borderRadius: '999px',
                  background: 'rgba(168,85,247,0.14)',
                  color: '#a855f7',
                }}
              >
                <Sparkles size={11} />2 Etapas ({tmpl.hookMode})
              </span>
            ) : (
              <span
                style={{
                  fontSize: '0.72rem',
                  padding: '0.15rem 0.55rem',
                  borderRadius: '999px',
                  background: 'var(--bg-tertiary)',
                  color: 'var(--text-muted)',
                }}
              >
                Disparo Direto
              </span>
            )}
          </div>
          <div
            style={{
              fontSize: '0.78rem',
              color: 'var(--text-muted)',
              marginTop: '0.3rem',
            }}
          >
            Usado em {tmpl.campaignsCount}{' '}
            {tmpl.campaignsCount === 1 ? 'campanha' : 'campanhas'} ·{' '}
            {tmpl.variants.length}{' '}
            {tmpl.variants.length === 1
              ? 'variação medida'
              : 'variações medidas'}
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div
            style={{
              fontSize: '1.5rem',
              fontWeight: 700,
              color: 'var(--success)',
            }}
          >
            {formatPct(tmpl.totalReplyRate)}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Taxa de resposta global
          </div>
        </div>
      </div>

      <div
        className="progress-container"
        style={{ height: '7px', marginBottom: '1rem' }}
      >
        <div
          className="progress-bar"
          style={{ width: `${barPct}%`, backgroundColor: 'var(--success)' }}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        {kpis.map((stat) => (
          <div
            key={stat.label}
            style={{
              padding: '0.65rem 0.75rem',
              borderRadius: '10px',
              background: 'var(--bg-tertiary)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
              {stat.label}
            </div>
            <div
              style={{
                fontSize: '0.9rem',
                fontWeight: 600,
                color: 'var(--text-primary)',
                marginTop: '0.15rem',
              }}
            >
              {stat.val}
            </div>
          </div>
        ))}
      </div>

      {tmpl.variants.length > 0 && (
        <div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{
              minHeight: '34px',
              padding: '0.4rem 0.85rem',
              fontSize: '0.8rem',
            }}
            onClick={onToggleExpand}
          >
            <MessageSquare size={14} />
            <span>
              {isExpanded
                ? 'Ocultar variações do template'
                : `Analisar ${tmpl.variants.length} ${
                    tmpl.variants.length === 1 ? 'variação' : 'variações'
                  } da mensagem principal`}
            </span>
            <ChevronDown
              size={14}
              style={{
                transform: isExpanded ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s',
              }}
            />
          </button>

          {isExpanded && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                marginTop: '1rem',
              }}
            >
              {tmpl.variants.map((v, vIdx) => (
                <VariantRowCard
                  key={`${tmpl.templateId}-var-${vIdx}`}
                  variant={v}
                  isChampion={vIdx === 0 && v.replies > 0}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
