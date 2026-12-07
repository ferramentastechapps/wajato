import React from 'react';
import { MessageSquare } from 'lucide-react';
import { MetricsData } from '@/components/metrics/metrics-types';

interface RateCardConfig {
  label: string;
  subtitle: string;
  rate: number;
  color: string;
}

export function MetricsRatesRow({
  statusCounts,
}: {
  statusCounts: MetricsData['statusCounts'];
}) {
  const { SENT, DELIVERED, READ, FAILED } = statusCounts;
  const processed = SENT + DELIVERED + READ + FAILED;
  const successful = SENT + DELIVERED + READ;

  const cards: RateCardConfig[] = [
    {
      label: 'Taxa de Entrega',
      subtitle: 'Mensagens entregues com sucesso',
      rate: successful > 0 ? ((DELIVERED + READ) / successful) * 100 : 0,
      color: 'var(--primary)',
    },
    {
      label: 'Taxa de Abertura',
      subtitle: 'Mensagens lidas pelo destinatário',
      rate: DELIVERED + READ > 0 ? (READ / (DELIVERED + READ)) * 100 : 0,
      color: '#3b82f6',
    },
    {
      label: 'Taxa de Falha',
      subtitle: 'Erros de número inválido ou queda',
      rate: processed > 0 ? (FAILED / processed) * 100 : 0,
      color: 'var(--error)',
    },
  ];

  return (
    <div className="dashboard-grid" style={{ marginBottom: '2.5rem' }}>
      {cards.map((card) => (
        <div
          key={card.label}
          className="card-glass"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '2rem',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100px',
              height: '100px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
              background: `conic-gradient(${card.color} ${card.rate}%, rgba(255,255,255,0.05) 0)`,
              marginBottom: '1rem',
            }}
          >
            <div
              style={{
                position: 'absolute',
                width: '84px',
                height: '84px',
                borderRadius: '50%',
                backgroundColor: 'var(--bg-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '1.25rem',
              }}
            >
              {card.rate.toFixed(1)}%
            </div>
          </div>
          <h4 style={{ fontSize: '1rem', marginBottom: '0.25rem' }}>
            {card.label}
          </h4>
          <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
            {card.subtitle}
          </span>
        </div>
      ))}
    </div>
  );
}

export function MetricsStatusDistribution({
  statusCounts,
}: {
  statusCounts: MetricsData['statusCounts'];
}) {
  const columns = [
    { label: 'Aguardando Fila', value: statusCounts.PENDING, color: undefined },
    { label: 'Enviadas', value: statusCounts.SENT, color: '#9ca3af' },
    { label: 'Entregues', value: statusCounts.DELIVERED, color: '#3b82f6' },
    { label: 'Lidas (Lido)', value: statusCounts.READ, color: '#10b981' },
    { label: 'Falhadas', value: statusCounts.FAILED, color: '#ef4444' },
  ];

  return (
    <div
      className="card-glass"
      style={{ padding: '1.75rem', marginBottom: '1rem' }}
    >
      <h3
        style={{
          fontSize: '1.125rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        <MessageSquare size={18} style={{ color: 'var(--primary)' }} />
        Distribuição Detalhada de Status
      </h3>

      <div className="dashboard-grid">
        {columns.map((col) => (
          <div
            key={col.label}
            style={{
              padding: '1rem',
              background: 'rgba(255,255,255,0.01)',
              border: '1px solid var(--border)',
              borderRadius: '10px',
              textAlign: 'center',
            }}
          >
            <span style={{ color: '#9ca3af', fontSize: '0.8rem' }}>
              {col.label}
            </span>
            <h4
              style={{
                fontSize: '1.5rem',
                margin: '0.25rem 0 0',
                ...(col.color ? { color: col.color } : {}),
              }}
            >
              {col.value.toLocaleString()}
            </h4>
          </div>
        ))}
      </div>
    </div>
  );
}
