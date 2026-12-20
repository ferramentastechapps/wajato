'use client';

import React from 'react';
import {
  Activity,
  AlertTriangle,
  Flame,
  HeartPulse,
  MessageSquare,
  Users,
} from 'lucide-react';
import type { WarmupCampaign, WarmupPool } from './warmup-page-types';

function KpiHighlightCard({
  label,
  value,
  subtext,
  accent,
  rgb,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  subtext: string;
  accent: string;
  rgb: string;
  icon: React.ComponentType<{ size?: number }>;
}) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '1.25rem 1.35rem',
        borderLeft: `4px solid ${accent}`,
        background: `linear-gradient(135deg, rgba(${rgb}, 0.08) 0%, rgba(255, 255, 255, 0.02) 100%)`,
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
        <span
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: 'var(--text-secondary)',
          }}
        >
          {label}
        </span>
        <div
          style={{
            padding: '0.4rem',
            borderRadius: '10px',
            background: `rgba(${rgb}, 0.16)`,
            color: accent,
            display: 'flex',
          }}
        >
          <Icon size={17} />
        </div>
      </div>
      <div
        style={{
          fontSize: '1.85rem',
          fontWeight: 700,
          color: 'var(--text-primary)',
          lineHeight: 1.15,
          marginBottom: '0.3rem',
        }}
      >
        {value}
      </div>
      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
        {subtext}
      </div>
    </div>
  );
}

export function WarmupStatsOverview({
  activeTab,
  onTabChange,
  campaigns,
  pools,
  apiKeyConfigured,
}: {
  activeTab: 'single' | 'pool' | 'chips';
  onTabChange: (tab: 'single' | 'pool' | 'chips') => void;
  campaigns: WarmupCampaign[];
  pools: WarmupPool[];
  apiKeyConfigured: boolean;
}) {
  const activeSingleCount = campaigns.filter(
    (c) => c.status === 'RUNNING'
  ).length;
  const pausedSingleCount = campaigns.filter(
    (c) => c.status === 'PAUSED'
  ).length;
  const activePoolCount = pools.filter((p) => p.status === 'RUNNING').length;
  const msgsTodaySingle = campaigns.reduce(
    (acc, c) => acc + (c.msgsSentToday || 0),
    0
  );
  const msgsTodayPool = pools.reduce(
    (acc, p) => acc + (p.msgsSentToday || 0),
    0
  );
  const avgHeatSingle =
    campaigns.length > 0
      ? Math.round(
          campaigns.reduce((acc, c) => acc + c.heatScore, 0) / campaigns.length
        )
      : 0;
  const avgHeatPool =
    pools.length > 0
      ? Math.round(
          pools.reduce((acc, p) => acc + p.heatScore, 0) / pools.length
        )
      : 0;

  return (
    <>
      {!apiKeyConfigured && (
        <div
          className="card-glass"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.85rem',
            padding: '1rem 1.25rem',
            borderLeft: '4px solid var(--warning)',
            marginBottom: '1.5rem',
            color: 'var(--text-primary)',
            fontSize: '0.86rem',
          }}
        >
          <div
            style={{
              padding: '0.45rem',
              borderRadius: '10px',
              background: 'rgba(245, 158, 11, 0.16)',
              color: 'var(--warning)',
              display: 'flex',
              flexShrink: 0,
            }}
          >
            <AlertTriangle size={18} />
          </div>
          <div>
            <strong style={{ color: 'var(--warning)', marginRight: '4px' }}>
              Chave da IA (Luna via teamsoclo) Ausente:
            </strong>
            <span style={{ color: 'var(--text-secondary)' }}>
              O sistema de aquecimento usará mensagens estáticas prontas
              (Spintax) até que você configure sua chave em{' '}
            </span>
            <a
              href="/chatbot"
              style={{
                color: 'var(--primary)',
                textDecoration: 'underline',
                fontWeight: 600,
              }}
            >
              Configurações do Chatbot
            </a>
            .
          </div>
        </div>
      )}

      <div
        className="card-glass"
        style={{
          padding: '0.85rem 1rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.6rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onTabChange('single')}
            className={
              activeTab === 'single' ? 'btn btn-primary' : 'btn btn-secondary'
            }
            style={{
              minHeight: '38px',
              padding: '0.45rem 1rem',
              fontSize: '0.84rem',
            }}
          >
            <Flame size={15} />
            <span>Chips Individuais ({campaigns.length})</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('pool')}
            className={
              activeTab === 'pool' ? 'btn btn-primary' : 'btn btn-secondary'
            }
            style={{
              minHeight: '38px',
              padding: '0.45rem 1rem',
              fontSize: '0.84rem',
            }}
          >
            <Users size={15} />
            <span>Grupos Mútuos / P2P ({pools.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onTabChange('chips')}
          className={
            activeTab === 'chips' ? 'btn btn-primary' : 'btn btn-secondary'
          }
          style={{
            minHeight: '38px',
            padding: '0.45rem 1rem',
            fontSize: '0.84rem',
          }}
        >
          <HeartPulse size={15} />
          <span>Saúde dos Chips</span>
        </button>
      </div>

      {activeTab === 'single' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.25rem',
            marginBottom: '1.75rem',
          }}
        >
          <KpiHighlightCard
            label="Ciclos Ativos"
            value={activeSingleCount}
            subtext={`${campaigns.length} ciclo${campaigns.length !== 1 ? 's' : ''} no total · ${pausedSingleCount} pausado${pausedSingleCount !== 1 ? 's' : ''}`}
            accent="#10b981"
            rgb="16, 185, 129"
            icon={Activity}
          />
          <KpiHighlightCard
            label="Mensagens Hoje"
            value={msgsTodaySingle.toLocaleString('pt-BR')}
            subtext="Total enviado nos ciclos individuais hoje"
            accent="#3b82f6"
            rgb="59, 130, 246"
            icon={MessageSquare}
          />
          <KpiHighlightCard
            label="Heat Score Médio"
            value={`${avgHeatSingle}/100`}
            subtext="Índice médio de maturação dos ciclos"
            accent="#f59e0b"
            rgb="245, 158, 11"
            icon={Flame}
          />
        </div>
      ) : activeTab === 'pool' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.25rem',
            marginBottom: '1.75rem',
          }}
        >
          <KpiHighlightCard
            label="Grupos P2P Ativos"
            value={activePoolCount}
            subtext={`${pools.length} grupo${pools.length !== 1 ? 's' : ''} configurado${pools.length !== 1 ? 's' : ''}`}
            accent="#3b82f6"
            rgb="59, 130, 246"
            icon={Users}
          />
          <KpiHighlightCard
            label="Mensagens Trocadas"
            value={msgsTodayPool.toLocaleString('pt-BR')}
            subtext="Total trocado entre chips nos pools hoje"
            accent="#0ea5e9"
            rgb="14, 165, 233"
            icon={MessageSquare}
          />
          <KpiHighlightCard
            label="Heat Score Médio"
            value={`${avgHeatPool}/100`}
            subtext="Aquecimento médio dos grupos mútuos"
            accent="#10b981"
            rgb="16, 185, 129"
            icon={Flame}
          />
        </div>
      ) : null}
    </>
  );
}
