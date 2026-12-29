import React from 'react';
import Link from 'next/link';
import {
  Send,
  Trash2,
  Play,
  Pause,
  StopCircle,
  Clock,
  Eye,
  Calendar,
  Coffee,
  Edit,
} from 'lucide-react';
import type { CampaignItem } from './campaigns-types';
import { isAwaitingRepliesOnly } from './campaign-filters';

function renderCampaignBadge(camp: CampaignItem) {
  const { status, scheduledAt: sch } = camp;
  if (status === 'DRAFT') {
    return sch ? (
      <span
        className="badge"
        style={{
          backgroundColor: '#6366f1',
          color: '#fff',
          borderColor: '#6366f1',
        }}
      >
        Agendada
      </span>
    ) : (
      <span className="badge badge-info">Rascunho</span>
    );
  }
  if (status === 'QUEUED')
    return <span className="badge badge-warning">Na Fila</span>;
  if (isAwaitingRepliesOnly(camp)) {
    return (
      <span
        className="badge badge-info"
        title="Todos os ganchos foram enviados; aguardando respostas para disparar o template principal."
      >
        Aguardando Respostas
      </span>
    );
  }
  if (status === 'SENDING') {
    return <span className="badge badge-success pulse-glow">Enviando</span>;
  }
  if (status === 'PAUSED')
    return <span className="badge badge-warning">Pausada</span>;
  if (status === 'COMPLETED')
    return <span className="badge badge-success">Concluída</span>;
  if (status === 'CANCELLED')
    return <span className="badge badge-error">Cancelada</span>;
  return <span className="badge badge-info">{status}</span>;
}

interface CampaignsListProps {
  loading: boolean;
  campaigns: CampaignItem[];
  hasActiveFilter?: boolean;
  onClearFilter?: () => void;
  onOpenCreateModal: () => void;
  onAction: (id: string, action: 'START' | 'PAUSE' | 'CANCEL') => void;
  onDelete: (id: string) => void;
}

export function CampaignsList({
  loading,
  campaigns,
  hasActiveFilter = false,
  onClearFilter,
  onOpenCreateModal,
  onAction,
  onDelete,
}: CampaignsListProps) {
  if (loading) {
    return (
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
        <span>Carregando campanhas...</span>
      </div>
    );
  }

  if (campaigns.length === 0) {
    return (
      <div
        className="card-glass"
        style={{ padding: '4rem', textAlign: 'center', color: '#6b7280' }}
      >
        <Send size={48} style={{ marginBottom: '1rem', strokeWidth: 1.5 }} />
        <p>
          {hasActiveFilter
            ? 'Nenhuma campanha encontrada para este filtro.'
            : 'Nenhuma campanha criada ainda.'}
        </p>
        {hasActiveFilter && onClearFilter ? (
          <button
            onClick={onClearFilter}
            className="btn btn-secondary campaign-action-btn"
            style={{ marginTop: '1rem' }}
          >
            Ver Todas as Campanhas
          </button>
        ) : (
          <button
            onClick={onOpenCreateModal}
            className="btn btn-primary"
            style={{ marginTop: '1rem' }}
          >
            Criar Primeira Campanha
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {campaigns.map((camp) => {
        const pct =
          camp.stats.total > 0 ? (camp.stats.sent / camp.stats.total) * 100 : 0;
        const awaitingReply = camp.stats.awaitingReply ?? 0;
        const waitingRepliesOnly = isAwaitingRepliesOnly(camp);

        return (
          <div key={camp.id} className="card-glass campaign-card">
            <div className="campaign-card-header">
              <div className="campaign-card-info">
                <h3 style={{ fontSize: '1.25rem', marginBottom: '0.25rem' }}>
                  {camp.name}
                </h3>
                <div className="campaign-card-meta">
                  {camp.company && (
                    <span>
                      Empresa:{' '}
                      <strong style={{ color: '#38bdf8' }}>
                        {camp.company.name}
                      </strong>
                    </span>
                  )}
                  <span>
                    Template: <strong>{camp.template.name}</strong>
                  </span>
                  {camp.group ? (
                    <span>
                      Grupo: <strong>{camp.group.name}</strong>
                    </span>
                  ) : camp.segment ? (
                    <span>
                      Segmento: <strong>{camp.segment.name}</strong>
                    </span>
                  ) : null}
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                    }}
                    translate="no"
                  >
                    <Clock size={12} />
                    {camp.delayMin} seg – {camp.delayMax} seg
                  </span>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      color: '#38bdf8',
                      fontWeight: 600,
                    }}
                    title="Janela de Horário Permitido"
                  >
                    ⏰ {String(camp.startHour ?? 8).padStart(2, '0')}h–
                    {String(camp.endHour ?? 20).padStart(2, '0')}h
                    {camp.saturdayStartHour != null &&
                      camp.saturdayEndHour != null &&
                      ` · Sáb ${String(camp.saturdayStartHour).padStart(2, '0')}h–${String(camp.saturdayEndHour).padStart(2, '0')}h`}
                    {camp.sundayStartHour != null &&
                      camp.sundayEndHour != null &&
                      ` · Dom ${String(camp.sundayStartHour).padStart(2, '0')}h–${String(camp.sundayEndHour).padStart(2, '0')}h`}
                  </span>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      color:
                        camp.instanceMode === 'SPECIFIC'
                          ? '#a78bfa'
                          : '#22c55e',
                      fontWeight: 600,
                    }}
                    title="Chip / Instância de Disparo"
                  >
                    📱{' '}
                    {camp.instanceMode === 'SPECIFIC' &&
                    camp.instanceNames?.length
                      ? `${camp.instanceNames.length} chip(s) fixo(s)`
                      : '⚡ Rotação 100% Maturados'}
                  </span>
                  {(camp.batchSize ?? 0) > 0 && (
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        color: '#a78bfa',
                      }}
                    >
                      <Coffee size={12} />
                      Pausa a cada {camp.batchSize} msgs
                    </span>
                  )}
                  {camp.scheduledAt && (
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        color: '#818cf8',
                        fontWeight: 600,
                      }}
                    >
                      <Calendar size={12} />
                      {new Date(camp.scheduledAt).toLocaleString('pt-BR')}
                    </span>
                  )}
                </div>
              </div>

              <div className="campaign-card-actions">
                {renderCampaignBadge(camp)}
                <div className="campaign-action-buttons">
                  {camp.status !== 'SENDING' && camp.status !== 'COMPLETED' && (
                    <button
                      onClick={() => onAction(camp.id, 'START')}
                      className="btn btn-primary campaign-action-btn"
                    >
                      <Play size={12} /> Disparar
                    </button>
                  )}
                  {camp.status === 'SENDING' && (
                    <button
                      onClick={() => onAction(camp.id, 'PAUSE')}
                      className="btn btn-secondary campaign-action-btn"
                      style={{
                        backgroundColor: '#d97706',
                        color: '#fff',
                        borderColor: '#d97706',
                      }}
                    >
                      <Pause size={12} /> Pausar
                    </button>
                  )}
                  {(camp.status === 'SENDING' || camp.status === 'PAUSED') && (
                    <button
                      onClick={() => onAction(camp.id, 'CANCEL')}
                      className="btn btn-danger campaign-action-btn"
                    >
                      <StopCircle size={12} /> Cancelar
                    </button>
                  )}
                  <Link
                    href={`/campaigns/${camp.id}`}
                    className="btn btn-secondary campaign-action-btn"
                  >
                    <Eye size={12} /> Detalhes
                  </Link>
                  {camp.status !== 'COMPLETED' &&
                    camp.status !== 'CANCELLED' && (
                      <Link
                        href={`/campaigns/edit/${camp.id}`}
                        className="btn btn-secondary campaign-action-btn"
                      >
                        <Edit size={12} /> Editar
                      </Link>
                    )}
                  <button
                    onClick={() => onDelete(camp.id)}
                    className="btn btn-secondary campaign-action-btn-icon"
                    style={{ color: '#ef4444' }}
                    disabled={camp.status === 'SENDING'}
                    title="Excluir campanha"
                    aria-label="Excluir campanha"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '0.25rem 0.75rem',
                  fontSize: '0.75rem',
                  color: '#9ca3af',
                  marginBottom: '0.25rem',
                }}
              >
                <span>
                  {waitingRepliesOnly
                    ? 'Ganchos enviados · aguardando respostas'
                    : 'Progresso'}
                </span>
                <span>
                  {camp.stats.sent}/{camp.stats.total} ({pct.toFixed(1)}%)
                </span>
              </div>
              <div className="progress-container" style={{ height: '10px' }}>
                <div
                  className={`progress-bar ${
                    camp.status === 'SENDING' && camp.stats.pending > 0
                      ? 'progress-bar-animated'
                      : ''
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              {(awaitingReply > 0 ||
                camp.stats.failed > 0 ||
                (camp.status === 'SENDING' && camp.stats.pending === 0)) && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.35rem 1rem',
                    fontSize: '0.72rem',
                    color: '#9ca3af',
                    marginTop: '0.5rem',
                  }}
                >
                  <span>
                    Na fila:{' '}
                    <strong style={{ color: 'var(--text-primary)' }}>
                      {camp.stats.pending}
                    </strong>
                  </span>
                  {awaitingReply > 0 && (
                    <span>
                      Aguardando resposta:{' '}
                      <strong style={{ color: '#38bdf8' }}>
                        {awaitingReply}
                      </strong>
                    </span>
                  )}
                  {camp.stats.failed > 0 && (
                    <span>
                      Falhas / Opt-out:{' '}
                      <strong style={{ color: '#f87171' }}>
                        {camp.stats.failed}
                      </strong>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
