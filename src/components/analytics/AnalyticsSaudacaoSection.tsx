'use client';

import React, { useMemo, useState } from 'react';
import { MessageCircleHeart, Search } from 'lucide-react';
import type { HookVariantStatItem, SaudacaoSummary } from '@/lib/analytics';
import { HookVariantCard, SaudacaoFunnelCard } from './SaudacaoCards';

type RoleFilter = 'ALL' | 'BASE' | 'VARIANT' | 'CUSTOM';
type SaudacaoSort = 'replyRate' | 'replies' | 'sent' | 'fullFunnel';

function compareHooks(
  a: HookVariantStatItem,
  b: HookVariantStatItem,
  sortBy: SaudacaoSort
): number {
  if (sortBy === 'replies') {
    return b.hookReplies - a.hookReplies || b.hookReplyRate - a.hookReplyRate;
  }
  if (sortBy === 'sent') return b.sent - a.sent;
  if (sortBy === 'fullFunnel') {
    return (
      b.fullFunnelRate - a.fullFunnelRate ||
      b.mainRepliesAfterHook - a.mainRepliesAfterHook
    );
  }
  return (
    b.hookReplyRate - a.hookReplyRate ||
    b.hookReplies - a.hookReplies ||
    b.sent - a.sent
  );
}

export function AnalyticsSaudacaoSection({
  summary,
  hookVariants,
}: {
  summary: SaudacaoSummary;
  hookVariants: HookVariantStatItem[];
}) {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [sortBy, setSortBy] = useState<SaudacaoSort>('replyRate');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hookVariants
      .filter((h) => {
        if (roleFilter !== 'ALL' && h.role !== roleFilter) return false;
        if (!q) return true;
        return (
          h.hookText.toLowerCase().includes(q) ||
          h.templateName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => compareHooks(a, b, sortBy));
  }, [hookVariants, roleFilter, sortBy, search]);

  if (summary.totalHooksSent === 0) {
    return (
      <div
        className="card-glass"
        style={{ padding: '3rem', textAlign: 'center' }}
      >
        <MessageCircleHeart
          size={36}
          style={{ color: '#a855f7', marginBottom: '0.75rem' }}
        />
        <h3 style={{ marginBottom: '0.4rem' }}>
          Nenhuma Saudação Base enviada neste período
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
          Ative o envio em 2 etapas (Mensagem Curta Principal / Saudação Base)
          em um Template para acompanhar taxas de abertura, respostas e
          conversão completa aqui.
        </p>
      </div>
    );
  }

  const maxHookReplyRate = Math.max(
    ...filtered.map((h) => h.hookReplyRate),
    0.01
  );
  const roleButtons: Array<{ id: RoleFilter; label: string }> = [
    { id: 'ALL', label: `Todas (${hookVariants.length})` },
    {
      id: 'BASE',
      label: `Saudação Base (${hookVariants.filter((h) => h.role === 'BASE').length})`,
    },
    {
      id: 'VARIANT',
      label: `Variações (${hookVariants.filter((h) => h.role === 'VARIANT').length})`,
    },
    {
      id: 'CUSTOM',
      label: `Textos anteriores (${hookVariants.filter((h) => h.role === 'CUSTOM').length})`,
    },
  ];

  return (
    <div>
      <SaudacaoFunnelCard summary={summary} />

      <div
        className="card-glass"
        style={{
          padding: '1rem 1.25rem',
          marginBottom: '1.25rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          {roleButtons.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRoleFilter(f.id)}
              className={
                roleFilter === f.id ? 'btn btn-primary' : 'btn btn-secondary'
              }
              style={{
                minHeight: '34px',
                padding: '0.35rem 0.8rem',
                fontSize: '0.78rem',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            gap: '0.6rem',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <div style={{ position: 'relative', width: '220px' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: '0.7rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              className="input-control"
              placeholder="Filtrar texto..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                paddingLeft: '2rem',
                paddingTop: '0.4rem',
                paddingBottom: '0.4rem',
                fontSize: '0.82rem',
              }}
            />
          </div>

          <select
            className="input-control"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SaudacaoSort)}
            style={{
              width: 'auto',
              padding: '0.4rem 0.7rem',
              fontSize: '0.82rem',
            }}
          >
            <option value="replyRate">Maior taxa de resposta</option>
            <option value="replies">Mais respostas (absoluto)</option>
            <option value="fullFunnel">Maior conversão até Principal</option>
            <option value="sent">Maior volume enviado</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        {filtered.map((item, idx) => (
          <HookVariantCard
            key={item.key}
            item={item}
            rank={idx + 1}
            maxHookReplyRate={maxHookReplyRate}
          />
        ))}
      </div>
    </div>
  );
}
