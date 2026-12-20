'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { logger } from '@/lib/logger';
import {
  exportCompleteAnalyticsCsv,
  type AnalyticsApiResponse,
  type AnalyticsFilterMeta,
  type AnalyticsPeriod,
  type AnalyticsTabId,
} from '@/components/analytics/analytics-types';
import { AnalyticsTopControls } from '@/components/analytics/AnalyticsTopControls';
import { AnalyticsOverviewSection } from '@/components/analytics/AnalyticsOverviewSection';
import { AnalyticsTemplatesSection } from '@/components/analytics/AnalyticsTemplatesSection';
import { AnalyticsSaudacaoSection } from '@/components/analytics/AnalyticsSaudacaoSection';
import { AnalyticsChipsSection } from '@/components/analytics/AnalyticsChipsSection';
import type { CompleteAnalyticsResult } from '@/lib/analytics';

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<AnalyticsPeriod>('all');
  const [campaignId, setCampaignId] = useState<string>('');
  const [companyId, setCompanyId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<AnalyticsTabId>('overview');

  const [analytics, setAnalytics] = useState<CompleteAnalyticsResult | null>(
    null
  );
  const [filtersMeta, setFiltersMeta] = useState<AnalyticsFilterMeta>({
    campaigns: [],
    companies: [],
  });
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);

  const fetchAnalytics = useCallback(
    async (initialLoad = false) => {
      if (initialLoad) setLoading(true);
      else setIsRefreshing(true);

      try {
        const params = new URLSearchParams({ days: period });
        if (campaignId) params.set('campaignId', campaignId);
        if (companyId) params.set('companyId', companyId);

        const response = await fetch(`/api/analytics?${params.toString()}`);
        if (response.ok) {
          const data = (await response.json()) as AnalyticsApiResponse;
          setAnalytics(data.analytics);
          setFiltersMeta(data.filtersMeta);
        }
      } catch (err) {
        logger.error('Erro ao carregar análise de respostas', {
          message: err instanceof Error ? err.message : String(err),
        });
      } finally {
        hasLoadedRef.current = true;
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [period, campaignId, companyId]
  );

  useEffect(() => {
    void fetchAnalytics(!hasLoadedRef.current);
  }, [fetchAnalytics]);

  const handleExportCsv = () => {
    if (!analytics) return;
    exportCompleteAnalyticsCsv(analytics);
  };

  return (
    <AppLayout title="Análise de Respostas">
      <AnalyticsTopControls
        period={period}
        onPeriodChange={setPeriod}
        campaignId={campaignId}
        onCampaignChange={setCampaignId}
        companyId={companyId}
        onCompanyChange={setCompanyId}
        filtersMeta={filtersMeta}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onRefresh={() => fetchAnalytics(false)}
        onExportCsv={handleExportCsv}
        isRefreshing={isRefreshing}
      />

      {loading ? (
        <div
          className="card-glass"
          style={{
            padding: '4rem',
            textAlign: 'center',
            color: 'var(--text-muted)',
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              border: '3px solid rgba(59, 130, 246, 0.15)',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          <span>Calculando análise de templates, saudações e chips...</span>
        </div>
      ) : !analytics ? (
        <div
          className="card-glass"
          style={{
            padding: '3rem',
            textAlign: 'center',
            color: 'var(--text-muted)',
          }}
        >
          Falha ao carregar análise de respostas. Tente novamente em instantes.
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <AnalyticsOverviewSection
              overview={analytics.overview}
              conversion={analytics.conversion}
              hookVsDirect={analytics.hookVsDirect}
              hourlyPerformance={analytics.hourlyPerformance}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'templates' && (
            <AnalyticsTemplatesSection templates={analytics.templates} />
          )}

          {activeTab === 'saudacao' && (
            <AnalyticsSaudacaoSection
              summary={analytics.saudacaoSummary}
              hookVariants={analytics.hookVariants}
            />
          )}

          {activeTab === 'chips' && (
            <AnalyticsChipsSection
              chips={analytics.chips}
              chipTemplateMatrix={analytics.chipTemplateMatrix}
              attributionCoverage={analytics.overview.chipAttributionCoverage}
            />
          )}
        </>
      )}

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </AppLayout>
  );
}
