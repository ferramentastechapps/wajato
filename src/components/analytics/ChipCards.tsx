'use client';

import React from 'react';
import { AlertTriangle, Heart, Layers } from 'lucide-react';
import type { ChipAnalyticsItem, ChipTemplateCrossItem } from '@/lib/analytics';
import { formatDurationSec, formatPct } from './analytics-types';

function healthColor(score: number): string {
  if (score > 80) return '#10b981';
  if (score > 45) return '#f59e0b';
  return '#ef4444';
}

export function ChipAnalyticsCard({
  chip,
  isChampion,
  maxReplyRate,
}: {
  chip: ChipAnalyticsItem;
  isChampion: boolean;
  maxReplyRate: number;
}) {
  const barPct = Math.min((chip.replyRate / maxReplyRate) * 100, 100);
  const hColor = healthColor(chip.healthScore);
  const stats = [
    {
      label: 'Disparos (Principal + Saud.)',
      val: `${chip.totalMessagesSent} (${chip.mainSent} + ${chip.hookSent})`,
      color: 'var(--text-primary)',
    },
    {
      label: 'Respostas (Princ. / Saud.)',
      val: `${chip.totalReplies} (${chip.mainReplies} / ${chip.hookReplies})`,
      color: 'var(--primary)',
    },
    {
      label: 'Entregues / Lidas',
      val: `${formatPct(chip.deliveryRate)} / ${formatPct(chip.readRate)}`,
      color: 'var(--text-primary)',
    },
    {
      label: 'Tempo Resp. / Opt-out',
      val: `${formatDurationSec(chip.avgResponseSec)} · ${chip.optOuts}`,
      color: 'var(--text-primary)',
    },
  ];

  return (
    <div
      className="card-glass"
      style={{
        padding: '1.35rem',
        border: isChampion
          ? '1px solid rgba(16,185,129,0.45)'
          : '1px solid var(--border)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '0.75rem',
          marginBottom: '0.75rem',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              flexWrap: 'wrap',
            }}
          >
            <strong
              style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}
            >
              {chip.profileName || chip.chipName}
            </strong>
            {chip.profileName && !chip.isLegacyUnknown && (
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                ({chip.chipName})
              </span>
            )}
          </div>
          <div
            style={{
              display: 'flex',
              gap: '0.45rem',
              flexWrap: 'wrap',
              marginTop: '0.35rem',
              alignItems: 'center',
            }}
          >
            {!chip.isLegacyUnknown && (
              <span
                className={
                  chip.status === 'CONNECTED'
                    ? 'badge badge-success'
                    : 'badge badge-error'
                }
              >
                {chip.status === 'CONNECTED' ? 'Online' : 'Offline'}
              </span>
            )}
            {isChampion && (
              <span className="badge badge-success">🏆 Chip Campeão</span>
            )}
            {!chip.isLegacyUnknown && chip.healthScore < 60 && (
              <span className="badge badge-warning">
                <AlertTriangle size={11} />
                Saúde {chip.healthScore}/100
              </span>
            )}
            {chip.phone && (
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {chip.phone}
              </span>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div
            style={{
              fontSize: '1.45rem',
              fontWeight: 700,
              color: 'var(--success)',
            }}
          >
            {formatPct(chip.replyRate)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            taxa resposta
          </div>
        </div>
      </div>

      <div
        className="progress-container"
        style={{ height: '6px', marginBottom: '0.9rem' }}
      >
        <div
          className="progress-bar"
          style={{ width: `${barPct}%`, backgroundColor: 'var(--success)' }}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '0.55rem',
          fontSize: '0.78rem',
          marginBottom: '0.85rem',
        }}
      >
        {stats.map((s) => (
          <div
            key={s.label}
            style={{
              padding: '0.5rem 0.65rem',
              borderRadius: '8px',
              background: 'var(--bg-tertiary)',
            }}
          >
            <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
              {s.label}
            </div>
            <strong style={{ color: s.color }}>{s.val}</strong>
          </div>
        ))}
      </div>

      {!chip.isLegacyUnknown && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
            borderTop: '1px solid var(--border)',
            paddingTop: '0.6rem',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            <Heart size={12} style={{ color: hColor }} />
            Saúde:{' '}
            <strong style={{ color: hColor }}>{chip.healthScore}/100</strong>
          </span>
          <span>
            Sem resp. hoje: {chip.unrepliedMsgCount}/{chip.maxUnrepliedLimit} ·
            Falhas: {chip.failed}
          </span>
        </div>
      )}
    </div>
  );
}

export function ChipTemplateMatrixCard({
  matrix,
}: {
  matrix: ChipTemplateCrossItem[];
}) {
  if (matrix.length === 0) return null;

  return (
    <div className="card-glass" style={{ padding: '1.5rem' }}>
      <h3
        style={{
          fontSize: '1.08rem',
          marginBottom: '0.3rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        <Layers size={18} style={{ color: 'var(--primary)' }} />
        Combinações Chip × Template (Quem converte melhor)
      </h3>
      <p
        style={{
          fontSize: '0.8rem',
          color: 'var(--text-muted)',
          marginBottom: '1rem',
        }}
      >
        Cruzamento entre cada chip e template para identificar as duplas mais
        responsivas.
      </p>

      <div style={{ overflowX: 'auto' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '0.84rem',
          }}
        >
          <thead>
            <tr
              style={{
                borderBottom: '1px solid var(--border)',
                color: 'var(--text-muted)',
                textAlign: 'left',
              }}
            >
              <th style={{ padding: '0.65rem 0.75rem' }}>Chip</th>
              <th style={{ padding: '0.65rem 0.75rem' }}>Template</th>
              <th style={{ padding: '0.65rem 0.75rem' }}>Contatos</th>
              <th style={{ padding: '0.65rem 0.75rem' }}>Lidas</th>
              <th style={{ padding: '0.65rem 0.75rem' }}>Respostas</th>
              <th style={{ padding: '0.65rem 0.75rem' }}>Taxa de Resposta</th>
            </tr>
          </thead>
          <tbody>
            {matrix.slice(0, 30).map((row) => (
              <tr
                key={`${row.chipName}::${row.templateId}`}
                style={{ borderBottom: '1px solid var(--border)' }}
              >
                <td style={{ padding: '0.65rem 0.75rem', fontWeight: 600 }}>
                  {row.chipDisplayName}
                </td>
                <td
                  style={{
                    padding: '0.65rem 0.75rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {row.templateName}
                </td>
                <td style={{ padding: '0.65rem 0.75rem' }}>
                  {row.contactsReached}
                </td>
                <td style={{ padding: '0.65rem 0.75rem' }}>{row.read}</td>
                <td
                  style={{
                    padding: '0.65rem 0.75rem',
                    fontWeight: 700,
                    color: 'var(--primary)',
                  }}
                >
                  {row.totalReplies}
                </td>
                <td style={{ padding: '0.65rem 0.75rem' }}>
                  <span
                    style={{
                      fontWeight: 700,
                      color:
                        row.replyRate > 0
                          ? 'var(--success)'
                          : 'var(--text-muted)',
                    }}
                  >
                    {formatPct(row.replyRate)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
