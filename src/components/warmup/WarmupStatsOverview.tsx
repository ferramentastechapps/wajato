'use client';

import React from 'react';
import { Flame, HeartPulse, Users } from 'lucide-react';
import type { WarmupCampaign, WarmupPool } from './warmup-page-types';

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
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '1rem',
            background: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            borderRadius: '12px',
            marginBottom: '1.5rem',
            color: 'rgba(255, 255, 255, 0.85)',
            fontSize: '0.88rem',
          }}
        >
          <span style={{ fontSize: '1.25rem' }}>⚠️</span>
          <div>
            <strong style={{ color: '#f59e0b', marginRight: '4px' }}>
              Chave da IA (Luna via teamsoclo) Ausente:
            </strong>
            O sistema de aquecimento usará mensagens estáticas prontas (Spintax)
            até que você configure sua chave. Você pode cadastrar sua chave em{' '}
            <a
              href="/chatbot"
              style={{
                color: '#f59e0b',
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
        style={{
          display: 'flex',
          gap: '1rem',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          paddingBottom: '0.5rem',
          marginBottom: '1.5rem',
        }}
      >
        <button
          onClick={() => onTabChange('single')}
          style={{
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'single' ? '2px solid #f59e0b' : 'none',
            color: activeTab === 'single' ? '#f59e0b' : 'rgba(255,255,255,0.5)',
            padding: '0.5rem 1rem',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            transition: 'color 0.2s',
          }}
        >
          <Flame size={16} />
          Chips Individuais ({campaigns.length})
        </button>
        <button
          onClick={() => onTabChange('pool')}
          style={{
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'pool' ? '2px solid #3b82f6' : 'none',
            color: activeTab === 'pool' ? '#3b82f6' : 'rgba(255,255,255,0.5)',
            padding: '0.5rem 1rem',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            transition: 'color 0.2s',
          }}
        >
          <Users size={16} />
          Grupos Mútuos / P2P ({pools.length})
        </button>
        <button
          onClick={() => onTabChange('chips')}
          style={{
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'chips' ? '2px solid #10b981' : 'none',
            color: activeTab === 'chips' ? '#10b981' : 'rgba(255,255,255,0.5)',
            padding: '0.5rem 1rem',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            transition: 'color 0.2s',
            marginLeft: 'auto',
          }}
        >
          <HeartPulse size={16} />
          Saúde dos Chips
        </button>
      </div>

      {activeTab === 'single' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          <div
            className="card"
            style={{ padding: '1rem', textAlign: 'center' }}
          >
            <div
              style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}
            >
              {activeSingleCount}
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.5)',
                marginTop: 4,
              }}
            >
              🟢 Ciclos Ativos
            </div>
          </div>
          <div
            className="card"
            style={{ padding: '1rem', textAlign: 'center' }}
          >
            <div
              style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f59e0b' }}
            >
              {msgsTodaySingle}
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.5)',
                marginTop: 4,
              }}
            >
              📨 Mensagens Hoje
            </div>
          </div>
          <div
            className="card"
            style={{ padding: '1rem', textAlign: 'center' }}
          >
            <div
              style={{ fontSize: '1.8rem', fontWeight: 800, color: '#ef4444' }}
            >
              {avgHeatSingle}
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.5)',
                marginTop: 4,
              }}
            >
              🔥 Heat Score Médio
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          <div
            className="card"
            style={{ padding: '1rem', textAlign: 'center' }}
          >
            <div
              style={{ fontSize: '1.8rem', fontWeight: 800, color: '#3b82f6' }}
            >
              {activePoolCount}
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.5)',
                marginTop: 4,
              }}
            >
              🟢 Grupos P2P Ativos
            </div>
          </div>
          <div
            className="card"
            style={{ padding: '1rem', textAlign: 'center' }}
          >
            <div
              style={{ fontSize: '1.8rem', fontWeight: 800, color: '#06b6d4' }}
            >
              {msgsTodayPool}
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.5)',
                marginTop: 4,
              }}
            >
              📨 Mensagens Trocadas
            </div>
          </div>
          <div
            className="card"
            style={{ padding: '1rem', textAlign: 'center' }}
          >
            <div
              style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}
            >
              {avgHeatPool}
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.5)',
                marginTop: 4,
              }}
            >
              🔥 Heat Score Médio
            </div>
          </div>
        </div>
      )}
    </>
  );
}
