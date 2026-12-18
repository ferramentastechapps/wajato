'use client';

import React, { useMemo, useState } from 'react';
import { Info, Smartphone } from 'lucide-react';
import type {
  AnalyticsOverview,
  ChipAnalyticsItem,
  ChipTemplateCrossItem,
} from '@/lib/analytics';
import { ChipAnalyticsCard, ChipTemplateMatrixCard } from './ChipCards';

type ChipSort = 'replyRate' | 'replies' | 'volume' | 'health';

function compareChips(
  a: ChipAnalyticsItem,
  b: ChipAnalyticsItem,
  sortBy: ChipSort
): number {
  if (a.isLegacyUnknown !== b.isLegacyUnknown) {
    return a.isLegacyUnknown ? 1 : -1;
  }
  if (sortBy === 'replies') {
    return b.totalReplies - a.totalReplies || b.replyRate - a.replyRate;
  }
  if (sortBy === 'volume') return b.totalMessagesSent - a.totalMessagesSent;
  if (sortBy === 'health') {
    return b.healthScore - a.healthScore || b.replyRate - a.replyRate;
  }
  return (
    b.replyRate - a.replyRate ||
    b.totalReplies - a.totalReplies ||
    b.totalMessagesSent - a.totalMessagesSent
  );
}

export function AnalyticsChipsSection({
  chips,
  chipTemplateMatrix,
  attributionCoverage,
}: {
  chips: ChipAnalyticsItem[];
  chipTemplateMatrix: ChipTemplateCrossItem[];
  attributionCoverage: AnalyticsOverview['chipAttributionCoverage'];
}) {
  const [sortBy, setSortBy] = useState<ChipSort>('replyRate');
  const [hideUnused, setHideUnused] = useState(true);

  const visibleChips = useMemo(() => {
    const filtered = hideUnused
      ? chips.filter((c) => c.contactsReached > 0 || c.failed > 0)
      : [...chips];
    return filtered.sort((a, b) => compareChips(a, b, sortBy));
  }, [chips, sortBy, hideUnused]);

  const championChipName = useMemo(() => {
    const eligible = chips.filter(
      (c) => !c.isLegacyUnknown && c.totalReplies > 0
    );
    return (
      (eligible.find((c) => c.contactsReached >= 5) || eligible[0])?.chipName ??
      null
    );
  }, [chips]);

  const maxReplyRate = Math.max(...visibleChips.map((c) => c.replyRate), 0.01);
  const mainCoveragePct =
    attributionCoverage.totalMain > 0
      ? (attributionCoverage.identifiedMain / attributionCoverage.totalMain) *
        100
      : 100;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div
        className="card-glass"
        style={{
          padding: '0.95rem 1.2rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          borderLeft: '4px solid var(--primary)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            fontSize: '0.82rem',
            color: 'var(--text-secondary)',
          }}
        >
          <Info size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <span>
            Cobertura de identificação por chip:{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {attributionCoverage.identifiedMain}/
              {attributionCoverage.totalMain}
            </strong>{' '}
            envios principais ({mainCoveragePct.toFixed(1)}%) e{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {attributionCoverage.identifiedHook}/
              {attributionCoverage.totalHook}
            </strong>{' '}
            saudações identificadas. Novos disparos gravam o chip diretamente no
            banco.
          </span>
        </div>
      </div>

      <div
        className="card-glass"
        style={{
          padding: '1rem 1.25rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.83rem',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={hideUnused}
            onChange={(e) => setHideUnused(e.target.checked)}
          />
          Mostrar apenas chips com disparos no período
        </label>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Ordenar por:
          </span>
          <select
            className="input-control"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ChipSort)}
            style={{ width: 'auto', padding: '0.45rem 0.75rem' }}
          >
            <option value="replyRate">Maior taxa de resposta</option>
            <option value="replies">Mais respostas (absoluto)</option>
            <option value="volume">Maior volume disparado</option>
            <option value="health">Melhor pontuação de saúde</option>
          </select>
        </div>
      </div>

      {visibleChips.length === 0 ? (
        <div
          className="card-glass"
          style={{ padding: '3rem', textAlign: 'center' }}
        >
          <Smartphone
            size={32}
            style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }}
          />
          <p style={{ color: 'var(--text-secondary)' }}>
            Nenhum chip possui disparos registrados neste filtro.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
            gap: '1.15rem',
          }}
        >
          {visibleChips.map((chip) => (
            <ChipAnalyticsCard
              key={chip.chipName}
              chip={chip}
              isChampion={chip.chipName === championChipName}
              maxReplyRate={maxReplyRate}
            />
          ))}
        </div>
      )}

      <ChipTemplateMatrixCard matrix={chipTemplateMatrix} />
    </div>
  );
}
