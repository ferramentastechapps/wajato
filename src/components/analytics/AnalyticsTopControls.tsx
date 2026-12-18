'use client';

import React from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Download,
  FileText,
  Layers,
  MessageCircleHeart,
  RefreshCw,
  Smartphone,
  TrendingUp,
} from 'lucide-react';
import type {
  AnalyticsFilterMeta,
  AnalyticsPeriod,
  AnalyticsTabId,
} from './analytics-types';

export function MetricsNavSwitcher({
  activeRoute,
}: {
  activeRoute: 'metrics' | 'analytics';
}) {
  return (
    <div
      style={{
        display: 'flex',
        gap: '0.5rem',
        flexWrap: 'wrap',
        marginBottom: '1.5rem',
        borderBottom: '1px solid var(--border)',
        paddingBottom: '0.75rem',
      }}
    >
      <Link
        href="/metrics"
        className={
          activeRoute === 'metrics' ? 'btn btn-primary' : 'btn btn-secondary'
        }
        style={{
          padding: '0.45rem 1rem',
          minHeight: '36px',
          fontSize: '0.84rem',
        }}
      >
        <BarChart3 size={16} />
        Métricas Gerais
      </Link>
      <Link
        href="/analytics"
        className={
          activeRoute === 'analytics' ? 'btn btn-primary' : 'btn btn-secondary'
        }
        style={{
          padding: '0.45rem 1rem',
          minHeight: '36px',
          fontSize: '0.84rem',
        }}
      >
        <TrendingUp size={16} />
        Análise de Respostas (Templates, Saudações & Chips)
      </Link>
    </div>
  );
}

const SUB_TABS: Array<{
  id: AnalyticsTabId;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}> = [
  { id: 'overview', label: 'Visão Geral & Funil', icon: Layers },
  { id: 'templates', label: 'Templates & Variações', icon: FileText },
  {
    id: 'saudacao',
    label: 'Saudação Base (Gancho)',
    icon: MessageCircleHeart,
  },
  { id: 'chips', label: 'Chips & Instâncias', icon: Smartphone },
];

export function AnalyticsTopControls({
  period,
  onPeriodChange,
  campaignId,
  onCampaignChange,
  companyId,
  onCompanyChange,
  filtersMeta,
  activeTab,
  onTabChange,
  onRefresh,
  onExportCsv,
  isRefreshing,
}: {
  period: AnalyticsPeriod;
  onPeriodChange: (p: AnalyticsPeriod) => void;
  campaignId: string;
  onCampaignChange: (id: string) => void;
  companyId: string;
  onCompanyChange: (id: string) => void;
  filtersMeta: AnalyticsFilterMeta;
  activeTab: AnalyticsTabId;
  onTabChange: (tab: AnalyticsTabId) => void;
  onRefresh: () => void;
  onExportCsv: () => void;
  isRefreshing: boolean;
}) {
  return (
    <div style={{ marginBottom: '1.75rem' }}>
      <MetricsNavSwitcher activeRoute="analytics" />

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
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.75rem',
            alignItems: 'center',
          }}
        >
          <select
            className="input-control"
            value={period}
            onChange={(e) => onPeriodChange(e.target.value as AnalyticsPeriod)}
            style={{
              width: 'auto',
              minWidth: '160px',
              padding: '0.45rem 0.75rem',
            }}
            aria-label="Filtrar período"
          >
            <option value="all">Todo o período</option>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
          </select>

          <select
            className="input-control"
            value={campaignId}
            onChange={(e) => onCampaignChange(e.target.value)}
            style={{
              width: 'auto',
              minWidth: '200px',
              maxWidth: '280px',
              padding: '0.45rem 0.75rem',
            }}
            aria-label="Filtrar campanha"
          >
            <option value="">Todas as campanhas</option>
            {filtersMeta.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {filtersMeta.companies.length > 0 && (
            <select
              className="input-control"
              value={companyId}
              onChange={(e) => onCompanyChange(e.target.value)}
              style={{
                width: 'auto',
                minWidth: '170px',
                padding: '0.45rem 0.75rem',
              }}
              aria-label="Filtrar empresa"
            >
              <option value="">Todas as empresas</option>
              {filtersMeta.companies.map((comp) => (
                <option key={comp.id} value={comp.id}>
                  {comp.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="btn btn-secondary"
            style={{
              minHeight: '36px',
              padding: '0.45rem 0.9rem',
              fontSize: '0.82rem',
            }}
          >
            <RefreshCw
              size={15}
              className={isRefreshing ? 'spin' : undefined}
            />
            Atualizar
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="btn btn-primary"
            style={{
              minHeight: '36px',
              padding: '0.45rem 0.95rem',
              fontSize: '0.82rem',
            }}
          >
            <Download size={15} />
            Exportar Análise (CSV)
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          flexWrap: 'wrap',
        }}
      >
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={active ? 'btn btn-primary' : 'btn btn-secondary'}
              style={{
                minHeight: '38px',
                padding: '0.5rem 1rem',
                fontSize: '0.84rem',
              }}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
