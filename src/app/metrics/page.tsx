'use client';

import React, { useState, useEffect } from 'react';
import { Download } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { logger } from '@/lib/logger';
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

export default function MetricsPage() {
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/metrics');
      if (response.ok) {
        const data = await response.json();
        setMetrics(data.metrics);
      }
    } catch (err) {
      logger.error('Erro ao carregar métricas', {
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  if (loading) {
    return (
      <AppLayout title="Métricas & Relatórios">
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
      </AppLayout>
    );
  }

  if (!metrics) {
    return (
      <AppLayout title="Métricas & Relatórios">
        <div
          className="card-glass"
          style={{ padding: '3rem', textAlign: 'center', color: '#9ca3af' }}
        >
          <span>
            Falha ao obter métricas. Verifique as tabelas do banco de dados.
          </span>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Métricas & Relatórios">
      <MetricsNavSwitcher activeRoute="metrics" />
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          marginBottom: '2rem',
        }}
      >
        <button
          onClick={() => exportMetricsToCsv(metrics.exportLogs)}
          className="btn btn-primary"
        >
          <Download size={16} />
          Exportar Relatório (CSV)
        </button>
      </div>

      <MetricsRatesRow statusCounts={metrics.statusCounts} />
      <MetricsDailyVolumeChart dailyHistory={metrics.dailyHistory || []} />
      <MetricsChipsAndFailuresGrid
        chipPerformance={metrics.chipPerformance}
        failedLogs={metrics.failedLogs}
      />
      <MetricsStatusDistribution statusCounts={metrics.statusCounts} />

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
