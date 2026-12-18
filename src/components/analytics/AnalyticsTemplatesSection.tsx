'use client';

import React, { useMemo, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import type { TemplateAnalyticsItem } from '@/lib/analytics';
import { TemplateAnalyticsCard } from './TemplateAnalyticsCard';

type TemplateSort = 'replyRate' | 'replies' | 'volume' | 'readRate';

function compareTemplates(
  a: TemplateAnalyticsItem,
  b: TemplateAnalyticsItem,
  sortBy: TemplateSort
): number {
  if (sortBy === 'replies') {
    return (
      b.totalReplies - a.totalReplies || b.totalReplyRate - a.totalReplyRate
    );
  }
  if (sortBy === 'volume') return b.contactsReached - a.contactsReached;
  if (sortBy === 'readRate') {
    return b.readRate - a.readRate || b.totalReplyRate - a.totalReplyRate;
  }
  return (
    b.totalReplyRate - a.totalReplyRate ||
    b.totalReplies - a.totalReplies ||
    b.contactsReached - a.contactsReached
  );
}

export function AnalyticsTemplatesSection({
  templates,
}: {
  templates: TemplateAnalyticsItem[];
}) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<TemplateSort>('replyRate');
  const [expandedTemplates, setExpandedTemplates] = useState<
    Record<string, boolean>
  >(() => (templates[0] ? { [templates[0].templateId]: true } : {}));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? templates.filter((t) => t.templateName.toLowerCase().includes(q))
      : [...templates];
    return list.sort((a, b) => compareTemplates(a, b, sortBy));
  }, [templates, search, sortBy]);

  if (templates.length === 0) {
    return (
      <div
        className="card-glass"
        style={{ padding: '3rem', textAlign: 'center' }}
      >
        <FileText
          size={32}
          style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }}
        />
        <p style={{ color: 'var(--text-secondary)' }}>
          Nenhum disparo por template encontrado no período selecionado.
        </p>
      </div>
    );
  }

  const maxReplyRate = Math.max(...filtered.map((t) => t.totalReplyRate), 0.01);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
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
        <div
          style={{ position: 'relative', flex: '1 1 240px', maxWidth: '360px' }}
        >
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: '0.75rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="text"
            className="input-control"
            placeholder="Buscar template..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              paddingLeft: '2.2rem',
              paddingTop: '0.45rem',
              paddingBottom: '0.45rem',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Ordenar por:
          </span>
          <select
            className="input-control"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TemplateSort)}
            style={{ width: 'auto', padding: '0.45rem 0.75rem' }}
          >
            <option value="replyRate">Maior taxa de resposta</option>
            <option value="replies">Mais respostas (absoluto)</option>
            <option value="volume">Maior volume enviado</option>
            <option value="readRate">Maior taxa de leitura</option>
          </select>
        </div>
      </div>

      {filtered.map((tmpl, idx) => (
        <TemplateAnalyticsCard
          key={tmpl.templateId}
          tmpl={tmpl}
          rank={idx + 1}
          maxReplyRate={maxReplyRate}
          isExpanded={Boolean(expandedTemplates[tmpl.templateId])}
          onToggleExpand={() =>
            setExpandedTemplates((prev) => ({
              ...prev,
              [tmpl.templateId]: !prev[tmpl.templateId],
            }))
          }
        />
      ))}
    </div>
  );
}
