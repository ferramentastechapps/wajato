'use client';

import React from 'react';
import { MessageCircle, MessageSquare, Send, ShieldAlert } from 'lucide-react';
import type {
  AnalyticsOverview,
  HourlyPerformancePoint,
  HookVsDirectStats,
} from '@/lib/analytics';
import type { ConversionMetricsSummary } from '@/lib/conversion-metrics';
import {
  formatDurationSec,
  formatPct,
  type AnalyticsTabId,
} from './analytics-types';
import { ConversionMetricsRow } from './ConversionMetricsRow';
import {
  ChampionsPodium,
  HourlyPerformanceCard,
  StrategyComparisonCard,
} from './OverviewCards';

function KpiCard({
  label,
  value,
  subtext,
  accent,
  icon: Icon,
}: {
  label: string;
  value: string;
  subtext: string;
  accent: string;
  icon: React.ComponentType<{ size?: number; style?: React.CSSProperties }>;
}) {
  return (
    <div className="card-glass" style={{ padding: '1.35rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '0.65rem',
        }}
      >
        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          {label}
        </span>
        <div
          style={{
            padding: '0.4rem',
            borderRadius: '10px',
            background: 'var(--bg-tertiary)',
            color: accent,
          }}
        >
          <Icon size={17} />
        </div>
      </div>
      <div
        style={{
          fontSize: '1.75rem',
          fontWeight: 700,
          color: 'var(--text-primary)',
          lineHeight: 1.15,
          marginBottom: '0.35rem',
        }}
      >
        {value}
      </div>
      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        {subtext}
      </div>
    </div>
  );
}

export function AnalyticsOverviewSection({
  overview,
  conversion,
  hookVsDirect,
  hourlyPerformance,
  onNavigateTab,
}: {
  overview: AnalyticsOverview;
  conversion?: ConversionMetricsSummary;
  hookVsDirect: HookVsDirectStats;
  hourlyPerformance: HourlyPerformancePoint[];
  onNavigateTab: (tab: AnalyticsTabId) => void;
}) {
  const effectiveConversion: ConversionMetricsSummary = conversion ?? {
    dispatchReplies: overview.totalReplies,
    dispatchHookReplies: overview.hookReplies,
    dispatchMainReplies: overview.mainReplies,
    dispatchContactsReached: overview.contactsReached,
    dispatchReplyRate: overview.replyRate,
    trialsGenerated: 0,
    trialsFromDispatches: 0,
    clientsConverted: 0,
    clientsFromTrials: 0,
    clientsFromDispatches: 0,
    trialToClientRate: 0,
  };

  return (
    <>
      <ConversionMetricsRow conversion={effectiveConversion} />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(225px, 1fr))',
          gap: '1.25rem',
          marginBottom: '2rem',
        }}
      >
        <KpiCard
          label="Respostas Totais (Engajamento)"
          value={formatPct(overview.replyRate)}
          subtext={`${overview.totalReplies} de ${overview.contactsReached} contatos (${overview.hookReplies} saudação · ${overview.mainReplies} template)`}
          accent="var(--success)"
          icon={MessageSquare}
        />
        <KpiCard
          label="Disparos & Leitura"
          value={overview.totalMessagesSent.toLocaleString('pt-BR')}
          subtext={`${overview.mainSent} principais + ${overview.hookSent} saudações · Entregues: ${formatPct(overview.deliveryRate)}`}
          accent="var(--primary)"
          icon={Send}
        />
        <KpiCard
          label="Tempo até Resposta"
          value={formatDurationSec(overview.medianResponseSec)}
          subtext={`Mediana · Média: ${formatDurationSec(overview.avgResponseSec)}`}
          accent="#a855f7"
          icon={MessageCircle}
        />
        <KpiCard
          label="Opt-outs & Falhas"
          value={formatPct(overview.optOutRate, 2)}
          subtext={`${overview.optOuts} pedidos de saída · ${overview.failed} falhas (${formatPct(overview.failureRate)})`}
          accent="var(--warning)"
          icon={ShieldAlert}
        />
      </div>

      <ChampionsPodium overview={overview} onNavigateTab={onNavigateTab} />
      <StrategyComparisonCard hookVsDirect={hookVsDirect} />
      <HourlyPerformanceCard hourlyPerformance={hourlyPerformance} />
    </>
  );
}
