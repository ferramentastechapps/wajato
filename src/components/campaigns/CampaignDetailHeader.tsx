import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Play,
  Pause,
  StopCircle,
  RefreshCw,
  Clock,
} from 'lucide-react';
import {
  CampaignDetails,
  renderCampaignStatusBadge,
} from '@/components/campaigns/campaign-detail-types';

interface CampaignDetailHeaderProps {
  campaign: CampaignDetails;
  isActionLoading: boolean;
  onAction: (action: 'START' | 'PAUSE' | 'CANCEL') => void;
  onRefresh: () => void;
}

export function CampaignDetailHeader({
  campaign,
  isActionLoading,
  onAction,
  onRefresh,
}: CampaignDetailHeaderProps) {
  const total = campaign.logs.length;
  const awaitingReply = campaign.logs.filter(
    (l) => l.status === 'PENDING' && l.hookStatus === 'SENT'
  ).length;
  const sent = campaign.logs.filter(
    (l) =>
      ['SENT', 'DELIVERED', 'READ'].includes(l.status) ||
      (l.status === 'PENDING' && l.hookStatus === 'SENT')
  ).length;
  const delivered = campaign.logs.filter((l) =>
    ['DELIVERED', 'READ'].includes(l.status)
  ).length;
  const read = campaign.logs.filter((l) => l.status === 'READ').length;
  const failed = campaign.logs.filter((l) => l.status === 'FAILED').length;
  const pending = Math.max(
    0,
    campaign.logs.filter((l) => l.status === 'PENDING').length - awaitingReply
  );
  const percent = total > 0 ? (sent / total) * 100 : 0;

  const summaryCards = [
    { label: 'Alvo Total', value: total, color: undefined },
    { label: 'Na Fila', value: pending, color: '#9ca3af' },
    ...(awaitingReply > 0
      ? [
          {
            label: 'Aguardando Resposta',
            value: awaitingReply,
            color: '#38bdf8',
          },
        ]
      : []),
    { label: 'Enviadas', value: sent, color: '#3b82f6' },
    { label: 'Entregues', value: delivered, color: '#3b82f6' },
    { label: 'Lidas (WhatsApp Webhook)', value: read, color: '#10b981' },
    { label: 'Falhas', value: failed, color: '#ef4444' },
  ];

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '2rem',
        }}
      >
        <Link
          href="/campaigns"
          className="btn btn-secondary campaign-action-btn"
          style={{ display: 'inline-flex', alignItems: 'center' }}
        >
          <ArrowLeft size={16} />
          Voltar
        </Link>

        <div className="campaign-detail-actions">
          {campaign.status !== 'SENDING' && campaign.status !== 'COMPLETED' && (
            <button
              onClick={() => onAction('START')}
              className="btn btn-primary campaign-action-btn"
              disabled={isActionLoading}
            >
              <Play size={16} />
              Iniciar / Retomar
            </button>
          )}
          {campaign.status === 'SENDING' && (
            <button
              onClick={() => onAction('PAUSE')}
              className="btn btn-secondary campaign-action-btn"
              style={{
                backgroundColor: '#d97706',
                color: '#fff',
                borderColor: '#d97706',
              }}
              disabled={isActionLoading}
            >
              <Pause size={16} />
              Pausar
            </button>
          )}
          {(campaign.status === 'SENDING' || campaign.status === 'PAUSED') && (
            <button
              onClick={() => onAction('CANCEL')}
              className="btn btn-danger campaign-action-btn"
              disabled={isActionLoading}
            >
              <StopCircle size={16} />
              Cancelar
            </button>
          )}
          <button
            onClick={onRefresh}
            className="btn btn-secondary campaign-action-btn"
          >
            <RefreshCw size={16} />
            Atualizar
          </button>
        </div>
      </div>

      <div
        className="card-glass campaign-card"
        style={{ marginBottom: '2rem' }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '1.5rem',
            marginBottom: '1.5rem',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
              {campaign.name}
            </h2>
            <div
              style={{
                display: 'flex',
                gap: '1.5rem',
                flexWrap: 'wrap',
                fontSize: '0.875rem',
                color: '#9ca3af',
              }}
            >
              <span>
                {campaign.group ? 'Grupo de Contatos:' : 'Segmento:'}{' '}
                <strong>
                  {campaign.group?.name || campaign.segment?.name || '-'}
                </strong>
              </span>
              <span>
                Template: <strong>{campaign.template.name}</strong>
              </span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                }}
                translate="no"
              >
                <Clock size={14} />
                Atraso por mensagem: {campaign.delayMin} seg a{' '}
                {campaign.delayMax} seg
              </span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  color: '#38bdf8',
                }}
              >
                ⏰ Janela de Horários:{' '}
                {String((campaign as any).startHour ?? 8).padStart(2, '0')}:00
                às {String((campaign as any).endHour ?? 20).padStart(2, '0')}:00
              </span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  color:
                    (campaign as any).instanceMode === 'SPECIFIC'
                      ? '#a78bfa'
                      : '#22c55e',
                  fontWeight: 600,
                }}
              >
                📱{' '}
                {(campaign as any).instanceMode === 'SPECIFIC' &&
                (campaign as any).instanceNames?.length
                  ? `${(campaign as any).instanceNames.join(', ')}`
                  : '⚡ Rotação Segura (Chips 100% Maturados)'}
              </span>
            </div>
          </div>
          <div>{renderCampaignStatusBadge(campaign.status)}</div>
        </div>

        <div style={{ marginTop: '1.5rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.875rem',
              color: '#9ca3af',
              marginBottom: '0.5rem',
            }}
          >
            <span>Status da Transmissão</span>
            <strong>
              {sent} / {total} Mensagens Processadas ({percent.toFixed(1)}%)
            </strong>
          </div>
          <div className="progress-container" style={{ height: '12px' }}>
            <div
              className={`progress-bar ${campaign.status === 'SENDING' && pending > 0 ? 'progress-bar-animated' : ''}`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="dashboard-grid" style={{ marginBottom: '2rem' }}>
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="card-glass"
            style={{ textAlign: 'center', padding: '1.25rem' }}
          >
            <span
              style={{ fontSize: '0.75rem', color: card.color || '#9ca3af' }}
            >
              {card.label}
            </span>
            <p
              style={{
                fontSize: '1.75rem',
                fontWeight: 700,
                marginTop: '0.25rem',
                ...(card.color ? { color: card.color } : {}),
              }}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>
    </>
  );
}
