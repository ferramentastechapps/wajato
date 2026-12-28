'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, ShieldAlert, X } from 'lucide-react';
import type {
  DisconnectionAnalysisItem,
  DisconnectionSummaryStats,
} from '@/lib/repositories/disconnection-analysis-repository';
import type { ChipPreDisconnectionAssessment } from '@/lib/chip-disconnection-predictor';
import { DisconnectionAnalysisRow } from './DisconnectionAnalysisRow';
import { PreDisconnectionRiskPanel } from './PreDisconnectionRiskPanel';

interface ApiResponse {
  analyses: DisconnectionAnalysisItem[];
  summary: DisconnectionSummaryStats;
  availableChips: string[];
  predictiveRisks?: ChipPreDisconnectionAssessment[];
}

function SummaryCards({ summary }: { summary: DisconnectionSummaryStats }) {
  const fmt = (v: number | null) => (v !== null ? `${v} msgs` : '—');
  const cards = [
    {
      label: 'Quedas registradas',
      value: String(summary.totalEvents),
      color: '#fca5a5',
    },
    {
      label: 'Média no dia ao cair',
      value: fmt(summary.avgMessagesTodayAtDrop),
      color: '#fcd34d',
    },
    {
      label: 'Menor volume ao cair',
      value: fmt(summary.minMessagesTodayAtDrop),
      color: '#93c5fd',
    },
    {
      label: 'Maior volume ao cair',
      value: fmt(summary.maxMessagesTodayAtDrop),
      color: '#fdba74',
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
        gap: '0.6rem',
      }}
    >
      {cards.map((card) => (
        <div
          key={card.label}
          style={{
            padding: '0.65rem 0.75rem',
            borderRadius: '8px',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.5)' }}>
            {card.label}
          </div>
          <div
            style={{
              fontSize: '0.98rem',
              fontWeight: 800,
              color: card.color,
              marginTop: '2px',
            }}
          >
            {card.value}
          </div>
        </div>
      ))}
    </div>
  );
}

function ModalContentList({
  loading,
  error,
  data,
}: {
  loading: boolean;
  error: string | null;
  data: ApiResponse | null;
}) {
  if (loading && !data) {
    return (
      <div
        style={{
          padding: '1.5rem',
          textAlign: 'center',
          fontSize: '0.8rem',
          color: 'rgba(255,255,255,0.55)',
        }}
      >
        Carregando análises de desconexão...
      </div>
    );
  }
  if (error) {
    return (
      <div
        style={{
          padding: '0.75rem',
          borderRadius: '8px',
          background: 'rgba(239,68,68,0.1)',
          color: '#fca5a5',
          fontSize: '0.76rem',
        }}
      >
        {error}
      </div>
    );
  }
  if (!data || data.analyses.length === 0) {
    return (
      <div
        style={{
          padding: '1.5rem',
          textAlign: 'center',
          borderRadius: '8px',
          background: 'rgba(255,255,255,0.025)',
          color: 'rgba(255,255,255,0.55)',
          fontSize: '0.78rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.4rem',
        }}
      >
        <History size={22} color="#94a3b8" />
        Nenhuma queda registrada para esse filtro.
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
      {data.analyses.map((item) => (
        <DisconnectionAnalysisRow key={item.id} item={item} />
      ))}
    </div>
  );
}

export function DisconnectionAnalysisModal({
  initialInstanceName,
  onClose,
}: {
  initialInstanceName?: string;
  onClose: () => void;
}) {
  const [selectedChip, setSelectedChip] = useState<string>(
    initialInstanceName || ''
  );
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalyses = useCallback(async (chipFilter: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ limit: '100' });
      if (chipFilter) qs.set('instanceName', chipFilter);
      const res = await fetch(`/api/whatsapp/disconnection-analyses?${qs}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body.error || 'Erro ao carregar análises de desconexão'
        );
      }
      setData((await res.json()) as ApiResponse);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao buscar histórico de quedas'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalyses(selectedChip);
  }, [selectedChip, loadAnalyses]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-content"
        style={{
          maxWidth: '760px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <ShieldAlert size={19} color="#ef4444" />
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem', color: 'white' }}>
                Histórico e Análise de Desconexões
              </h3>
              <div
                style={{
                  fontSize: '0.72rem',
                  color: 'rgba(255,255,255,0.55)',
                  marginTop: '2px',
                }}
              >
                Volume de disparos no dia e na semana no momento em que cada
                chip desconectou
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            aria-label="Fechar histórico"
          >
            <X size={18} />
          </button>
        </div>

        <div
          className="modal-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.6rem',
              flexWrap: 'wrap',
            }}
          >
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <label
                htmlFor="disconnection-chip-filter"
                style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.65)' }}
              >
                Filtrar chip:
              </label>
              <select
                id="disconnection-chip-filter"
                className="form-input"
                style={{
                  padding: '0.3rem 0.6rem',
                  fontSize: '0.76rem',
                  minWidth: '180px',
                }}
                value={selectedChip}
                onChange={(e) => setSelectedChip(e.target.value)}
              >
                <option value="">Todos os chips</option>
                {(data?.availableChips || []).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.72rem' }}
              onClick={() => void loadAnalyses(selectedChip)}
              disabled={loading}
            >
              <RefreshCw size={13} className={loading ? 'spin' : ''} />
              Atualizar
            </button>
          </div>

          {data && <SummaryCards summary={data.summary} />}
          {data && <PreDisconnectionRiskPanel risks={data.predictiveRisks} />}
          <ModalContentList loading={loading} error={error} data={data} />
        </div>
      </div>
    </div>
  );
}
