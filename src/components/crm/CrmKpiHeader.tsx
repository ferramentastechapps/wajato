'use client';

import React from 'react';
import { Award, DollarSign, Inbox, TrendingUp } from 'lucide-react';
import { formatCurrency, type PipelineMetrics } from './crm-types';

export function CrmKpiHeader({ metrics }: { metrics: PipelineMetrics }) {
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
      <div
        className="card-glass"
        style={{
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          background:
            'linear-gradient(135deg, rgba(59,130,246,0.08) 0%, rgba(255,255,255,0.02) 100%)',
          border: '1px solid rgba(59,130,246,0.2)',
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(59,130,246,0.15)',
            color: '#60a5fa',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <TrendingUp size={22} />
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
            Leads no Funil
          </div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>
            {metrics.totalLeads}
          </div>
        </div>
      </div>

      <div
        className="card-glass"
        style={{
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          background:
            'linear-gradient(135deg, rgba(59, 130, 246,0.08) 0%, rgba(255,255,255,0.02) 100%)',
          border: '1px solid rgba(59, 130, 246,0.2)',
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(59, 130, 246,0.15)',
            color: '#3b82f6',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <DollarSign size={22} />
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
            Pipeline Total
          </div>
          <div
            style={{ fontSize: '1.4rem', fontWeight: 700, color: '#3b82f6' }}
          >
            {formatCurrency(metrics.totalPipelineValue)}
          </div>
        </div>
      </div>

      <div
        className="card-glass"
        style={{
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          background:
            'linear-gradient(135deg, rgba(245,158,11,0.08) 0%, rgba(255,255,255,0.02) 100%)',
          border: '1px solid rgba(245,158,11,0.2)',
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(245,158,11,0.15)',
            color: '#fbbf24',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Award size={22} />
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
            Fechados / Ganhos ({metrics.wonCount})
          </div>
          <div
            style={{ fontSize: '1.4rem', fontWeight: 700, color: '#fbbf24' }}
          >
            {formatCurrency(metrics.totalWonValue)}
          </div>
        </div>
      </div>

      <div
        className="card-glass"
        style={{
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          background:
            'linear-gradient(135deg, rgba(168,85,247,0.08) 0%, rgba(255,255,255,0.02) 100%)',
          border: '1px solid rgba(168,85,247,0.2)',
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(168,85,247,0.15)',
            color: '#c084fc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Inbox size={22} />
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
            Novos Sem Estágio
          </div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>
            {metrics.unassignedCount}
          </div>
        </div>
      </div>
    </div>
  );
}
