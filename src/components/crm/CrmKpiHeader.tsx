'use client';

import React from 'react';
import { Award, DollarSign, Inbox, TrendingUp } from 'lucide-react';
import { formatCurrency, type PipelineMetrics } from './crm-types';

function KpiStatCard({
  label,
  value,
  valueColor,
  rgb,
  iconColor,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  valueColor: string;
  rgb: string;
  iconColor: string;
  icon: React.ReactNode;
}) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '1rem 1.25rem',
        display: 'flex',
        alignItems: 'center',
        gap: '1rem',
        background: `linear-gradient(135deg, rgba(${rgb},0.08) 0%, rgba(255,255,255,0.02) 100%)`,
        border: `1px solid rgba(${rgb},0.2)`,
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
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
      <div>
        <div
          style={{
            fontSize: '0.72rem',
            color: '#9ca3af',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}
        >
          {label}
        </div>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: valueColor }}>
          {value}
        </div>
      </div>
    </div>
  );
}

export function CrmKpiHeader({ metrics }: { metrics: PipelineMetrics }) {
  const items = [
    {
      label: 'Leads no Funil',
      value: metrics.totalLeads,
      valueColor: 'white',
      rgb: '59,130,246',
      iconColor: '#60a5fa',
      icon: <TrendingUp size={22} />,
    },
    {
      label: 'Pipeline Total',
      value: formatCurrency(metrics.totalPipelineValue),
      valueColor: '#3b82f6',
      rgb: '59,130,246',
      iconColor: '#3b82f6',
      icon: <DollarSign size={22} />,
    },
    {
      label: `Fechados / Ganhos (${metrics.wonCount})`,
      value: formatCurrency(metrics.totalWonValue),
      valueColor: '#fbbf24',
      rgb: '245,158,11',
      iconColor: '#fbbf24',
      icon: <Award size={22} />,
    },
    {
      label: 'Novos Sem Estágio',
      value: metrics.unassignedCount,
      valueColor: 'white',
      rgb: '168,85,247',
      iconColor: '#c084fc',
      icon: <Inbox size={22} />,
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        gap: '1rem',
        marginBottom: '1.5rem',
        animation: 'fadeIn 0.25s ease',
      }}
    >
      {items.map((item) => (
        <KpiStatCard key={item.label} {...item} />
      ))}
    </div>
  );
}
