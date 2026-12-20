'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { logger } from '@/lib/logger';
import type { AnalyticsPeriod } from '@/lib/analytics/periods';
import {
  MetricsData,
  exportMetricsToCsv,
} from '@/components/metrics/metrics-types';
import {
  MetricsRatesRow,
  MetricsStatusDistribution,
} from '@/components/metrics/MetricsRatesAndDistribution';
import { MetricsDailyVolumeChart } from '@/components/metrics/MetricsDailyVolumeChart';
import { MetricsChipsAndFailuresGrid } from '@/components/metrics/MetricsChipsAndFailuresGrid';
import { MetricsNavSwitcher } from '@/components/analytics/AnalyticsTopControls';
import { PeriodFilterBar } from '@/components/analytics/PeriodFilterBar';
import { ConversionMetricsRow } from '@/components/analytics/ConversionMetricsRow';

export default function MetricsPage() {
  const [period, setPeriod] = useState<AnalyticsPeriod>('all');
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);

  const fetchMetrics = useCallback(
    async (initialLoad = false) => {
      if (initialLoad) setLoading(true);
      else setIsRefreshing(true);

      try {
        const params = new URLSearchParams({ days: period });
        const response = await fetch(`/api/metrics?${params.toString()}`);
        if (response.ok) {
          const data = await response.json();
          setMetrics(data.metrics);
        }
      } catch (err) {
        logger.error('Erro ao carregar métricas', {
          message: err instanceof Error ? err.message : String(err),
        });
      } finally {
        hasLoadedRef.current = true;
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [period]
  );

  useEffect(() => {
    void fetchMetrics(!hasLoadedRef.current);
  }, [fetchMetrics]);

  return (
    <AppLayout title="Métricas & Relatórios">
      <MetricsNavSwitcher activeRoute="metrics" />

      <div
        className="card-glass"
        style={{
          padding: '1rem 1.25rem',
          marginBottom: '1.5rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <PeriodFilterBar period={period} onChange={setPeriod} />

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => fetchMetrics(false)}
            disabled={isRefreshing || loading}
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
            onClick={() => metrics && exportMetricsToCsv(metrics.exportLogs)}
            disabled={!metrics}
            className="btn btn-primary"
            style={{
              minHeight: '36px',
              padding: '0.45rem 0.95rem',
              fontSize: '0.82rem',
            }}
          >
            <Download size={15} />
            Exportar Relatório (CSV)
          </button>
        </div>
      </div>

      {loading ? (
        <div
          className="card-glass"
          style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af' }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              border: '3px solid rgba(59, 130, 246,0.1)',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          <span>Carregando métricas...</span>
        </div>
      ) : !metrics ? (
        <div
          className="card-glass"
          style={{ padding: '3rem', textAlign: 'center', color: '#9ca3af' }}
        >
          <span>
            Falha ao obter métricas. Verifique as tabelas do banco de dados.
          </span>
        </div>
      ) : (
        <>
          {metrics.conversion && (
            <ConversionMetricsRow conversion={metrics.conversion} />
          )}
          <MetricsRatesRow statusCounts={metrics.statusCounts} />
          <MetricsDailyVolumeChart
            dailyHistory={metrics.dailyHistory || []}
            period={period}
          />
          <MetricsChipsAndFailuresGrid
            chipPerformance={metrics.chipPerformance}
            failedLogs={metrics.failedLogs}
          />
          <MetricsStatusDistribution statusCounts={metrics.statusCounts} />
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
