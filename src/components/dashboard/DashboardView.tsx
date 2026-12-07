'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle,
  RefreshCw,
  Send,
  Smartphone,
  TrendingUp,
  Users,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { logger } from '@/lib/logger';
import {
  DashboardActivitySection,
  type DashboardStats,
  type RecentCampaign,
} from './DashboardActivitySection';

interface InstanceSummary {
  name: string;
  status: string;
  phone: string | null;
  profileName: string | null;
}

function DashboardConnectionsBanner({
  instances,
  loaded,
  refreshing,
  onRefresh,
}: {
  instances: InstanceSummary[];
  loaded: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const totalConnected = instances.filter(
    (i) => i.status === 'CONNECTED'
  ).length;
  const totalDisconnected = instances.filter(
    (i) => i.status === 'DISCONNECTED'
  ).length;

  const summaryText = !loaded
    ? 'Verificando conexões…'
    : instances.length === 0
      ? 'Nenhum chip de WhatsApp conectado ou cadastrado. Vá em Conexões para adicionar um chip.'
      : `Você tem ${instances.length} chip(s) cadastrado(s) (${totalConnected} Online e ${totalDisconnected} Offline).`;

  return (
    <div
      className="card-glass card-glow"
      style={{ marginBottom: '2rem', padding: '1.5rem' }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1.5rem',
        }}
      >
        <div>
          <h3
            style={{
              fontSize: '1.15rem',
              marginBottom: '0.4rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <Smartphone style={{ color: '#10b981' }} size={20} />
            Status de Conexões WhatsApp
          </h3>
          <p
            style={{
              color: '#9ca3af',
              fontSize: '0.85rem',
              maxWidth: '550px',
              margin: 0,
            }}
          >
            {summaryText}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <Link
            href="/connections"
            className="btn btn-primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <span>Gerenciar Conexões</span>
            <ArrowRight size={16} />
          </Link>
          <button
            onClick={onRefresh}
            className="btn btn-secondary"
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
            Atualizar Painel
          </button>
        </div>
      </div>

      {instances.length > 0 && (
        <div
          style={{
            marginTop: '1.25rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid rgba(255,255,255,0.06)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          {instances.slice(0, 6).map((inst) => (
            <div
              key={inst.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.4rem 0.75rem',
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.06)',
                borderRadius: '20px',
                fontSize: '0.78rem',
                color: 'white',
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background:
                    inst.status === 'CONNECTED' ? '#10b981' : '#ef4444',
                }}
              />
              <strong>{inst.profileName || inst.name}</strong>
              {inst.phone && (
                <span style={{ color: 'rgba(255,255,255,0.4)' }}>
                  ({inst.phone})
                </span>
              )}
            </div>
          ))}
          {instances.length > 6 && (
            <span
              style={{
                fontSize: '0.78rem',
                color: '#9ca3af',
                paddingTop: '0.4rem',
              }}
            >
              e mais {instances.length - 6} chip(s)...
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function DashboardStatsGrid({ stats }: { stats: DashboardStats }) {
  const cards = [
    {
      label: 'Contatos Cadastrados',
      value: stats.totalContacts.toLocaleString(),
      icon: <Users size={24} />,
      iconStyle: undefined,
    },
    {
      label: 'Campanhas Criadas',
      value: String(stats.totalCampaigns),
      icon: <Send size={24} />,
      iconStyle: {
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        color: '#3b82f6',
      },
    },
    {
      label: 'Mensagens Enviadas',
      value: stats.totalSent.toLocaleString(),
      icon: <CheckCircle size={24} />,
      iconStyle: {
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        color: '#10b981',
      },
    },
    {
      label: 'Taxa de Sucesso',
      value: `${stats.successRate.toFixed(1)}%`,
      icon: <TrendingUp size={24} />,
      iconStyle: {
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        color: '#f59e0b',
      },
    },
  ];

  return (
    <div className="dashboard-grid">
      {cards.map((card) => (
        <div key={card.label} className="card-glass stats-card">
          <div className="stats-icon" style={card.iconStyle}>
            {card.icon}
          </div>
          <div className="stats-info">
            <span className="stats-label">{card.label}</span>
            <span className="stats-value">{card.value}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DashboardView({
  initialStats,
  initialCampaigns,
}: {
  initialStats: DashboardStats;
  initialCampaigns: RecentCampaign[];
}) {
  const [stats] = useState<DashboardStats>(initialStats);
  const [campaigns] = useState<RecentCampaign[]>(initialCampaigns);
  const [refreshing, setRefreshing] = useState(false);
  const [instances, setInstances] = useState<InstanceSummary[]>([]);
  const [loadedConnections, setLoadedConnections] = useState(false);

  useEffect(() => {
    const loadConnections = async () => {
      try {
        const res = await fetch('/api/whatsapp/instances');
        if (res.ok) setInstances(await res.json());
      } catch (err) {
        logger.error('Erro ao buscar conexões no dashboard', {
          message: err instanceof Error ? err.message : String(err),
        });
      } finally {
        setLoadedConnections(true);
      }
    };
    loadConnections();
  }, []);

  const refreshStats = () => {
    setRefreshing(true);
    try {
      window.location.reload();
    } catch (err) {
      logger.error('Erro ao atualizar painel', {
        message: err instanceof Error ? err.message : String(err),
      });
      setRefreshing(false);
    }
  };

  return (
    <AppLayout title="Dashboard">
      <DashboardConnectionsBanner
        instances={instances}
        loaded={loadedConnections}
        refreshing={refreshing}
        onRefresh={refreshStats}
      />
      <DashboardStatsGrid stats={stats} />
      <DashboardActivitySection campaigns={campaigns} stats={stats} />
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </AppLayout>
  );
}
