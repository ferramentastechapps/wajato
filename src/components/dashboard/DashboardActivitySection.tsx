import React from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle, Send } from 'lucide-react';

export interface DashboardStats {
  totalContacts: number;
  totalCampaigns: number;
  totalSent: number;
  successRate: number;
  sentToday: number;
  pendingMessages: number;
}

export interface RecentCampaign {
  id: string;
  name: string;
  groupName: string;
  status: string;
  sentCount: number;
  totalCount: number;
  createdAt: string;
}

const STATUS_STYLE_MAP: Record<string, string> = {
  SENDING: 'badge-success',
  COMPLETED: 'badge-success',
  PAUSED: 'badge-warning',
  CANCELLED: 'badge-error',
  QUEUED: 'badge-info',
};

const STATUS_TEXT_MAP: Record<string, string> = {
  SENDING: 'Enviando',
  QUEUED: 'Na Fila',
  PAUSED: 'Pausada',
  COMPLETED: 'Concluída',
  CANCELLED: 'Cancelada',
};

function RecentCampaignsCard({ campaigns }: { campaigns: RecentCampaign[] }) {
  return (
    <div className="card-glass">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
        }}
      >
        <h3 style={{ fontSize: '1.125rem' }}>Campanhas Recentes</h3>
        <Link
          href="/campaigns"
          style={{ fontSize: '0.875rem', color: '#3b82f6', fontWeight: 600 }}
        >
          Ver todas
        </Link>
      </div>

      {campaigns.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '3rem 1rem',
            color: '#6b7280',
          }}
        >
          <Send size={32} style={{ marginBottom: '1rem', strokeWidth: 1.5 }} />
          <p>Nenhuma campanha criada ainda.</p>
          <Link
            href="/campaigns"
            className="btn btn-primary"
            style={{ marginTop: '1rem', display: 'inline-flex' }}
          >
            Nova Campanha
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {campaigns.map((camp) => {
            const percent =
              camp.totalCount > 0
                ? (camp.sentCount / camp.totalCount) * 100
                : 0;
            const badgeCls = STATUS_STYLE_MAP[camp.status] || 'badge-info';
            const badgeText = STATUS_TEXT_MAP[camp.status] || camp.status;

            return (
              <div
                key={camp.id}
                style={{
                  padding: '1.25rem',
                  backgroundColor: 'rgba(255,255,255,0.02)',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    marginBottom: '0.5rem',
                  }}
                >
                  <div>
                    <h4
                      style={{
                        fontSize: '1rem',
                        fontWeight: 600,
                        marginBottom: '0.25rem',
                      }}
                    >
                      {camp.name}
                    </h4>
                    <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                      Grupo: {camp.groupName}
                    </span>
                  </div>
                  <span className={`badge ${badgeCls}`}>{badgeText}</span>
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.75rem',
                      color: '#9ca3af',
                      marginBottom: '0.25rem',
                    }}
                  >
                    <span>Progresso de Envio</span>
                    <span>
                      {camp.sentCount} / {camp.totalCount} ({percent.toFixed(0)}
                      %)
                    </span>
                  </div>
                  <div className="progress-container">
                    <div
                      className={`progress-bar ${camp.status === 'SENDING' ? 'progress-bar-animated' : ''}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DailySummaryAndTips({ stats }: { stats: DashboardStats }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="card-glass" style={{ flex: 1 }}>
        <h3 style={{ fontSize: '1.125rem', marginBottom: '1.25rem' }}>
          Envios de Hoje
        </h3>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-around',
            textAlign: 'center',
            margin: '1rem 0',
          }}
        >
          <div>
            <span
              style={{ fontSize: '2rem', fontWeight: 700, color: '#3b82f6' }}
            >
              {stats.sentToday}
            </span>
            <p
              style={{
                fontSize: '0.75rem',
                color: '#9ca3af',
                marginTop: '0.25rem',
              }}
            >
              Enviadas Hoje
            </p>
          </div>
          <div
            style={{
              borderLeft: '1px solid var(--border)',
              paddingLeft: '2rem',
            }}
          >
            <span
              style={{ fontSize: '2rem', fontWeight: 700, color: '#f59e0b' }}
            >
              {stats.pendingMessages}
            </span>
            <p
              style={{
                fontSize: '0.75rem',
                color: '#9ca3af',
                marginTop: '0.25rem',
              }}
            >
              Mensagens Pendentes
            </p>
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'rgba(59, 130, 246,0.04)',
            border: '1px solid rgba(59, 130, 246,0.1)',
            borderRadius: '8px',
            padding: '0.75rem 1rem',
            fontSize: '0.75rem',
            color: '#9ca3af',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            marginTop: '1.5rem',
          }}
        >
          <CheckCircle size={14} style={{ color: '#3b82f6', flexShrink: 0 }} />
          <span>
            Dica: Para manter a saúde do seu chip, não envie mais que 200
            mensagens por dia.
          </span>
        </div>
      </div>

      <div className="card-glass" style={{ flex: 1 }}>
        <h3
          style={{
            fontSize: '1.125rem',
            marginBottom: '1rem',
            color: '#ef4444',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <AlertTriangle size={18} />
          Recomendações Anti-Banimento
        </h3>
        <ul
          style={{
            fontSize: '0.8125rem',
            color: '#9ca3af',
            paddingLeft: '1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            lineHeight: '1.4',
          }}
        >
          <li>
            Use um chip **secundário** (nunca o seu principal ou corporativo).
          </li>
          <li>
            Aqueça o chip conversando com pessoas conhecidas por alguns dias
            antes de disparar.
          </li>
          <li>
            Configure o delay entre mensagens para no mínimo **20-40 segundos**.
          </li>
          <li>
            Evite mandar mensagens puras com links logo no primeiro contato.
          </li>
          <li>
            Use variáveis como {'{{nome}}'} para que cada mensagem seja
            ligeiramente única.
          </li>
        </ul>
      </div>
    </div>
  );
}

export function DashboardActivitySection({
  campaigns,
  stats,
}: {
  campaigns: RecentCampaign[];
  stats: DashboardStats;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(450px, 100%), 1fr))',
        gap: '2rem',
      }}
    >
      <RecentCampaignsCard campaigns={campaigns} />
      <DailySummaryAndTips stats={stats} />
    </div>
  );
}
