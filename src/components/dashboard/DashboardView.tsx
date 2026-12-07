'use client';

import React, { useState, useEffect } from 'react';
import {
  Users,
  Send,
  CheckCircle,
  RefreshCw,
  TrendingUp,
  Smartphone,
  ArrowRight,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import Link from 'next/link';
import {
  DashboardActivitySection,
  type DashboardStats,
  type RecentCampaign,
} from './DashboardActivitySection';

interface DashboardViewProps {
  initialStats: DashboardStats;
  initialCampaigns: RecentCampaign[];
}

export default function DashboardView({
  initialStats,
  initialCampaigns,
}: DashboardViewProps) {
  const [stats] = useState<DashboardStats>(initialStats);
  const [campaigns] = useState<RecentCampaign[]>(initialCampaigns);
  const [refreshing, setRefreshing] = useState(false);
  const [instances, setInstances] = useState<
    {
      name: string;
      status: string;
      phone: string | null;
      profileName: string | null;
    }[]
  >([]);
  const [loadedConnections, setLoadedConnections] = useState(false);

  // Carrega resumo de conexões
  const fetchConnectionsSummary = async () => {
    try {
      const res = await fetch('/api/whatsapp/instances');
      if (res.ok) {
        setInstances(await res.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadedConnections(true);
    }
  };

  useEffect(() => {
    fetchConnectionsSummary();
  }, []);

  const refreshStats = async () => {
    setRefreshing(true);
    try {
      window.location.reload();
    } catch (err) {
      console.error('Erro ao atualizar painel:', err);
      setRefreshing(false);
    }
  };

  const totalConnected = instances.filter(
    (i) => i.status === 'CONNECTED'
  ).length;
  const totalDisconnected = instances.filter(
    (i) => i.status === 'DISCONNECTED'
  ).length;

  return (
    <AppLayout title="Dashboard">
      {/* Seção superior de Status da Conexão Multichips */}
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
              {!loadedConnections
                ? 'Verificando conexões…'
                : instances.length === 0
                  ? 'Nenhum chip de WhatsApp conectado ou cadastrado. Vá em Conexões para adicionar um chip.'
                  : `Você tem ${instances.length} chip(s) cadastrado(s) (${totalConnected} Online e ${totalDisconnected} Offline).`}
            </p>
          </div>

          <div
            style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}
          >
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
              onClick={refreshStats}
              className="btn btn-secondary"
              disabled={refreshing}
            >
              <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
              Atualizar Painel
            </button>
          </div>
        </div>

        {/* Resumo visual rápido dos chips ativos */}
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

      {/* Grid de Estatísticas Gerais */}
      <div className="dashboard-grid">
        <div className="card-glass stats-card">
          <div className="stats-icon">
            <Users size={24} />
          </div>
          <div className="stats-info">
            <span className="stats-label">Contatos Cadastrados</span>
            <span className="stats-value">
              {stats.totalContacts.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="card-glass stats-card">
          <div
            className="stats-icon"
            style={{
              backgroundColor: 'rgba(59, 130, 246, 0.1)',
              color: '#3b82f6',
            }}
          >
            <Send size={24} />
          </div>
          <div className="stats-info">
            <span className="stats-label">Campanhas Criadas</span>
            <span className="stats-value">{stats.totalCampaigns}</span>
          </div>
        </div>

        <div className="card-glass stats-card">
          <div
            className="stats-icon"
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              color: '#10b981',
            }}
          >
            <CheckCircle size={24} />
          </div>
          <div className="stats-info">
            <span className="stats-label">Mensagens Enviadas</span>
            <span className="stats-value">
              {stats.totalSent.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="card-glass stats-card">
          <div
            className="stats-icon"
            style={{
              backgroundColor: 'rgba(245, 158, 11, 0.1)',
              color: '#f59e0b',
            }}
          >
            <TrendingUp size={24} />
          </div>
          <div className="stats-info">
            <span className="stats-label">Taxa de Sucesso</span>
            <span className="stats-value">{stats.successRate.toFixed(1)}%</span>
          </div>
        </div>
      </div>

      {/* Campanhas Recentes e Métricas Rápida */}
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
