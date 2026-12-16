'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Megaphone,
  XCircle,
} from 'lucide-react';
import type { SubscriptionTab } from '@/components/subscriptions/subscriptions-types';

export interface SubscriptionStatsSummary {
  total: number;
  active: number;
  expiringSoon: number;
  trial: number;
  expired: number;
  pendingLeads: number;
  convertedFromCampaigns: number;
}

interface SubscriptionsStatsBarProps {
  stats: SubscriptionStatsSummary;
  activeTab: SubscriptionTab;
  onSelectTab: (tab: SubscriptionTab) => void;
}

export function SubscriptionsStatsBar({
  stats,
  activeTab,
  onSelectTab,
}: SubscriptionsStatsBarProps) {
  const cards: Array<{
    tab: SubscriptionTab;
    label: string;
    value: number;
    subtext: string;
    color: string;
    icon: React.ReactNode;
  }> = [
    {
      tab: 'active',
      label: 'Assinaturas Ativas',
      value: stats.active,
      subtext: `de ${stats.total} no total`,
      color: '#10b981',
      icon: <CheckCircle2 size={18} />,
    },
    {
      tab: 'expiring',
      label: 'Vencendo em 3 dias',
      value: stats.expiringSoon,
      subtext: 'atenção de renovação',
      color: '#f59e0b',
      icon: <AlertTriangle size={18} />,
    },
    {
      tab: 'trial',
      label: 'Em Teste',
      value: stats.trial,
      subtext: 'oportunidades abertas',
      color: '#3b82f6',
      icon: <Clock size={18} />,
    },
    {
      tab: 'expired',
      label: 'Vencidas',
      value: stats.expired,
      subtext: 'para reativar',
      color: '#ef4444',
      icon: <XCircle size={18} />,
    },
    {
      tab: 'disparos',
      label: 'Dos Disparos',
      value: stats.pendingLeads,
      subtext: `${stats.convertedFromCampaigns} já assinaram`,
      color: '#a855f7',
      icon: <Megaphone size={18} />,
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '0.85rem',
        marginBottom: '1.25rem',
      }}
    >
      {cards.map((c) => {
        const selected = activeTab === c.tab;
        return (
          <button
            key={c.tab}
            type="button"
            onClick={() => onSelectTab(selected ? 'all' : c.tab)}
            className="card-glass"
            style={{
              padding: '0.95rem 1.1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.9rem',
              borderLeft: `3px solid ${c.color}`,
              textAlign: 'left',
              cursor: 'pointer',
              outline: selected ? `1px solid ${c.color}66` : 'none',
              background: selected ? `${c.color}12` : undefined,
              transition: 'transform 0.15s, background 0.15s',
            }}
          >
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: `${c.color}18`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: c.color,
                flexShrink: 0,
              }}
            >
              {c.icon}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '1.45rem',
                  fontWeight: 700,
                  color: c.color,
                  lineHeight: 1.05,
                }}
              >
                {c.value}
              </div>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  marginTop: '0.2rem',
                }}
              >
                {c.label}
              </div>
              <div
                style={{
                  fontSize: '0.7rem',
                  color: 'var(--text-muted)',
                  marginTop: '0.1rem',
                }}
              >
                {c.subtext}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
