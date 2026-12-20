'use client';

import React from 'react';
import { Award, Clock, Sparkles, TrendingUp } from 'lucide-react';
import { getEffectiveSubscriptionStatus } from '@/lib/subscriptions-expiry';
import { formatCurrency, type PipelineMetrics, type Stage } from './crm-types';

function KpiStatCard({
  label,
  value,
  sublabel,
  valueColor,
  rgb,
  iconColor,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  sublabel?: string;
  valueColor: string;
  rgb: string;
  iconColor: string;
  icon: React.ReactNode;
}) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '0.95rem 1.15rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.9rem',
        background: `linear-gradient(135deg, rgba(${rgb},0.08) 0%, rgba(255,255,255,0.02) 100%)`,
        border: `1px solid rgba(${rgb},0.2)`,
      }}
    >
      <div
        style={{
          width: 42,
          height: 42,
          borderRadius: 12,
          background: `rgba(${rgb},0.15)`,
          color: iconColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: '0.7rem',
            color: '#9ca3af',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}
        >
          {label}
        </div>
        <div
          style={{ fontSize: '1.32rem', fontWeight: 700, color: valueColor }}
        >
          {value}
        </div>
        {sublabel && (
          <div style={{ fontSize: '0.68rem', color: '#9ca3af' }}>
            {sublabel}
          </div>
        )}
      </div>
    </div>
  );
}

export function CrmKpiHeader({
  metrics,
  stages = [],
  unassigned = [],
}: {
  metrics: PipelineMetrics;
  stages?: Stage[];
  unassigned?: Stage['contacts'];
}) {
  const allContacts = [...stages.flatMap((s) => s.contacts), ...unassigned];
  let repliedCount = 0;
  let trialActiveCount = 0;
  let recoveryCount = 0;
  let signedUpCount = 0;

  for (const c of allContacts) {
    const summary = c.crmSummary;
    const sub = summary?.subscription;
    const effectiveStatus = sub
      ? getEffectiveSubscriptionStatus(sub.status, sub.expiresAt)
      : null;
    if (effectiveStatus === 'active') {
      signedUpCount++;
    } else if (sub) {
      const isExpired =
        effectiveStatus === 'expired' ||
        new Date(sub.expiresAt).getTime() <= Date.now();
      if (isExpired) recoveryCount++;
      else trialActiveCount++;
    }
    if (summary?.campaignStatus === 'REPLIED') repliedCount++;
  }

  const effectiveWonCount = Math.max(metrics.wonCount, signedUpCount);

  const items = [
    {
      label: 'Leads no Funil',
      value: metrics.totalLeads,
      sublabel:
        metrics.unassignedCount > 0
          ? `${metrics.unassignedCount} sem estágio`
          : `${repliedCount} responderam`,
      valueColor: 'white',
      rgb: '59,130,246',
      iconColor: '#60a5fa',
      icon: <TrendingUp size={21} />,
    },
    {
      label: 'Em Teste / Responderam',
      value: trialActiveCount,
      sublabel: `${repliedCount} responderam no chat`,
      valueColor: '#c4b5fd',
      rgb: '139,92,246',
      iconColor: '#a78bfa',
      icon: <Sparkles size={21} />,
    },
    {
      label: 'Recuperação / Vencidos',
      value: recoveryCount,
      sublabel: 'Prontos para remarketing',
      valueColor: '#fb923c',
      rgb: '249,115,22',
      iconColor: '#f97316',
      icon: <Clock size={21} />,
    },
    {
      label: `Assinaram / Ganhos (${effectiveWonCount})`,
      value:
        metrics.totalWonValue > 0
          ? formatCurrency(metrics.totalWonValue)
          : `${effectiveWonCount} ativos`,
      sublabel:
        metrics.totalPipelineValue > 0
          ? `Pipeline: ${formatCurrency(metrics.totalPipelineValue)}`
          : 'Conversão automática',
      valueColor: '#34d399',
      rgb: '16,185,129',
      iconColor: '#10b981',
      icon: <Award size={21} />,
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        gap: '1rem',
        marginBottom: '1.25rem',
        animation: 'fadeIn 0.25s ease',
      }}
    >
      {items.map((item) => (
        <KpiStatCard key={item.label} {...item} />
      ))}
    </div>
  );
}
