import React from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  ShieldAlert,
  Heart,
} from 'lucide-react';
import { ChipMetric, FailedLog } from '@/components/metrics/metrics-types';

function getHealthColor(score: number): string {
  if (score > 80) return '#10b981';
  if (score > 40) return '#f59e0b';
  return '#ef4444';
}

export function MetricsChipsAndFailuresGrid({
  chipPerformance,
  failedLogs,
}: {
  chipPerformance: ChipMetric[];
  failedLogs: FailedLog[];
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))',
        gap: '2.5rem',
        marginBottom: '2.5rem',
      }}
    >
      <div className="card-glass" style={{ padding: '1.75rem' }}>
        <h3
          style={{
            fontSize: '1.125rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <Smartphone size={18} style={{ color: '#3b82f6' }} />
          Desempenho & Saúde dos Chips (Rotativos)
        </h3>

        {chipPerformance.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: '#6b7280',
              padding: '3rem 1rem',
            }}
          >
            <ShieldAlert
              size={32}
              style={{ color: '#ef4444', marginBottom: '1rem' }}
            />
            <p>Nenhum chip de WhatsApp conectado ou monitorado.</p>
          </div>
        ) : (
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
          >
            {chipPerformance.map((chip) => {
              const limitPercentage = Math.min(
                (chip.dailyMsgCount / 200) * 100,
                100
              );
              const healthColor = getHealthColor(chip.healthScore);

              return (
                <div
                  key={chip.name}
                  style={{
                    padding: '1rem',
                    backgroundColor: 'rgba(255,255,255,0.01)',
                    border: '1px solid var(--border)',
                    borderRadius: '12px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: '0.95rem' }}>
                        {chip.profileName || chip.name}
                      </strong>
                      {chip.phone && (
                        <span
                          style={{
                            color: '#6b7280',
                            fontSize: '0.8rem',
                            marginLeft: '0.5rem',
                          }}
                        >
                          ({chip.phone})
                        </span>
                      )}
                    </div>

                    <span
                      style={{
                        fontSize: '0.75rem',
                        padding: '0.125rem 0.5rem',
                        borderRadius: '20px',
                        background:
                          chip.status === 'CONNECTED'
                            ? 'rgba(16,185,129,0.1)'
                            : 'rgba(239,68,68,0.1)',
                        color:
                          chip.status === 'CONNECTED' ? '#10b981' : '#ef4444',
                        fontWeight: 600,
                      }}
                    >
                      {chip.status === 'CONNECTED' ? 'Online' : 'Offline'}
                    </span>
                  </div>

                  <div style={{ marginBottom: '0.75rem' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.75rem',
                        color: '#9ca3af',
                        marginBottom: '0.25rem',
                      }}
                    >
                      <span>Cota diária (Máx 200 msgs)</span>
                      <span>
                        {chip.dailyMsgCount} / 200 ({limitPercentage.toFixed(0)}
                        %)
                      </span>
                    </div>
                    <div
                      className="progress-container"
                      style={{ height: '6px' }}
                    >
                      <div
                        className="progress-bar"
                        style={{
                          width: `${limitPercentage}%`,
                          backgroundColor:
                            limitPercentage > 85 ? '#f59e0b' : '#3b82f6',
                        }}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.75rem',
                    }}
                  >
                    <span
                      style={{
                        color: '#9ca3af',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <Heart size={12} style={{ color: healthColor }} />
                      Pontuação de Saúde (Reputação Antiban)
                    </span>
                    <strong style={{ color: healthColor, fontSize: '0.85rem' }}>
                      {chip.healthScore}/100
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div
        className="card-glass"
        style={{ display: 'flex', flexDirection: 'column', padding: '1.75rem' }}
      >
        <h3
          style={{
            fontSize: '1.125rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            color: '#ef4444',
          }}
        >
          <AlertOctagon size={18} />
          Últimos Erros e Falhas (Máx. 50)
        </h3>

        {failedLogs.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: '#6b7280',
              padding: '5rem 1rem',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CheckCircle2
              size={32}
              style={{ color: '#10b981', marginBottom: '1rem' }}
            />
            <p>Nenhuma falha de envio registrada!</p>
          </div>
        ) : (
          <div
            style={{
              maxHeight: '350px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
              paddingRight: '0.25rem',
            }}
          >
            {failedLogs.map((log) => (
              <div
                key={log.id}
                style={{
                  padding: '1rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.03)',
                  border: '1px solid rgba(239, 68, 68, 0.1)',
                  borderRadius: '10px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '0.25rem',
                    fontSize: '0.8125rem',
                  }}
                >
                  <strong>
                    {log.contact.name || 'Sem nome'} ({log.contact.phone})
                  </strong>
                  <span style={{ color: '#9ca3af' }}>
                    {new Date(log.updatedAt).toLocaleTimeString('pt-BR')}
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
                  Campanha: <strong>{log.campaign.name}</strong>
                </div>
                <div
                  style={{
                    fontSize: '0.75rem',
                    color: '#ef4444',
                    marginTop: '0.5rem',
                    display: 'flex',
                    gap: '0.25rem',
                    alignItems: 'center',
                  }}
                >
                  <AlertTriangle size={12} style={{ flexShrink: 0 }} />
                  <span>Erro: {log.error || 'Erro interno no Evolution'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
