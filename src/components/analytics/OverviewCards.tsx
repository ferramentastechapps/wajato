'use client';

import React, { useState } from 'react';
import { Award, Clock, Smartphone, Sparkles, TrendingUp } from 'lucide-react';
import type {
  AnalyticsOverview,
  HourlyPerformancePoint,
  HookVsDirectStats,
} from '@/lib/analytics';
import { formatPct, type AnalyticsTabId } from './analytics-types';

function PodiumCard({
  title,
  accent,
  icon: Icon,
  mainText,
  subText,
  emptyText,
  buttonLabel,
  onClick,
  clampTwoLines,
}: {
  title: string;
  accent: string;
  icon: React.ComponentType<{ size?: number }>;
  mainText: string | null;
  subText: string | null;
  emptyText: string;
  buttonLabel: string;
  onClick: () => void;
  clampTwoLines?: boolean;
}) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '1.35rem',
        borderLeft: `4px solid ${accent}`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.75rem',
      }}
    >
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontSize: '0.78rem',
            color: accent,
            fontWeight: 600,
            marginBottom: '0.4rem',
          }}
        >
          <Icon size={15} />
          {title}
        </div>
        {mainText ? (
          <>
            <div
              style={{
                fontSize: clampTwoLines ? '0.92rem' : '1.05rem',
                fontWeight: clampTwoLines ? 600 : 700,
                color: 'var(--text-primary)',
                marginBottom: '0.3rem',
                ...(clampTwoLines
                  ? {
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical' as const,
                      overflow: 'hidden',
                    }
                  : {}),
              }}
            >
              {mainText}
            </div>
            <div
              style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}
            >
              {subText}
            </div>
          </>
        ) : (
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {emptyText}
          </div>
        )}
      </div>
      <button
        type="button"
        className="btn btn-secondary"
        style={{
          alignSelf: 'flex-start',
          minHeight: '32px',
          fontSize: '0.75rem',
          padding: '0.3rem 0.75rem',
        }}
        onClick={onClick}
      >
        {buttonLabel}
      </button>
    </div>
  );
}

export function ChampionsPodium({
  overview,
  onNavigateTab,
}: {
  overview: AnalyticsOverview;
  onNavigateTab: (tab: AnalyticsTabId) => void;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
        gap: '1.25rem',
        marginBottom: '2rem',
      }}
    >
      <PodiumCard
        title="TEMPLATE COM MAIS RESPOSTAS"
        accent="var(--primary)"
        icon={Award}
        mainText={overview.bestTemplate?.name ?? null}
        subText={
          overview.bestTemplate
            ? `${formatPct(overview.bestTemplate.replyRate)} (${overview.bestTemplate.replies} respostas em ${overview.bestTemplate.contactsReached} contatos)`
            : null
        }
        emptyText="Ainda sem respostas suficientes para ranquear templates."
        buttonLabel="Ver análise de Templates"
        onClick={() => onNavigateTab('templates')}
      />

      <PodiumCard
        title="MELHOR SAUDAÇÃO BASE / GANCHO"
        accent="#a855f7"
        icon={Sparkles}
        mainText={overview.bestHook ? `“${overview.bestHook.hookText}”` : null}
        subText={
          overview.bestHook
            ? `${formatPct(overview.bestHook.replyRate)} (${overview.bestHook.replies}/${overview.bestHook.sent}) · ${overview.bestHook.templateName}`
            : null
        }
        emptyText="Ainda sem respostas à Saudação Base registradas."
        buttonLabel="Ver análise da Saudação Base"
        onClick={() => onNavigateTab('saudacao')}
        clampTwoLines
      />

      <PodiumCard
        title="CHIP CAMPEÃO EM RESPOSTAS"
        accent="var(--success)"
        icon={Smartphone}
        mainText={overview.bestChip?.displayName ?? null}
        subText={
          overview.bestChip
            ? `${formatPct(overview.bestChip.replyRate)} (${overview.bestChip.replies} respostas em ${overview.bestChip.contactsReached} contatos)`
            : null
        }
        emptyText="Ainda sem respostas atribuídas a chips."
        buttonLabel="Ver análise de Chips"
        onClick={() => onNavigateTab('chips')}
      />
    </div>
  );
}

export function StrategyComparisonCard({
  hookVsDirect,
}: {
  hookVsDirect: HookVsDirectStats;
}) {
  const { withHook, direct } = hookVsDirect;
  const rows = [
    {
      label: 'Taxa de Resposta (Engajamento Total)',
      hookVal: `${formatPct(withHook.anyReplyRate)} (${withHook.anyReplies}/${withHook.contactsReached})`,
      directVal: `${formatPct(direct.mainReplyRate)} (${direct.mainReplies}/${direct.contactsReached})`,
      hookRatio: withHook.anyReplyRate,
      directRatio: direct.mainReplyRate,
    },
    {
      label: 'Taxa de Leitura (Abertura)',
      hookVal: formatPct(withHook.readRate),
      directVal: formatPct(direct.readRate),
      hookRatio: withHook.readRate,
      directRatio: direct.readRate,
    },
    {
      label: 'Resposta ao Template Principal (pós-etapa)',
      hookVal: `${formatPct(withHook.mainReplyRate)} (${withHook.mainReplies}/${withHook.mainSent})`,
      directVal: `${formatPct(direct.mainReplyRate)} (${direct.mainReplies}/${direct.mainSent})`,
      hookRatio: withHook.mainReplyRate,
      directRatio: direct.mainReplyRate,
    },
    {
      label: 'Taxa de Opt-out (Pedidos de saída)',
      hookVal: formatPct(withHook.optOutRate, 2),
      directVal: formatPct(direct.optOutRate, 2),
      hookRatio: withHook.optOutRate,
      directRatio: direct.optOutRate,
    },
  ];

  return (
    <div
      className="card-glass"
      style={{ padding: '1.5rem', marginBottom: '2rem' }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.25rem',
        }}
      >
        <div>
          <h3
            style={{
              fontSize: '1.1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <TrendingUp size={18} style={{ color: '#a855f7' }} />
            Comparativo: Saudação Base (2 Etapas) vs Disparo Direto
          </h3>
          <p
            style={{
              fontSize: '0.8rem',
              color: 'var(--text-muted)',
              marginTop: '0.25rem',
            }}
          >
            Avalia se iniciar com a Mensagem Curta Principal (Saudação Base)
            gera mais respostas do que enviar a oferta direto.
          </p>
        </div>
        <div
          style={{
            display: 'flex',
            gap: '1rem',
            fontSize: '0.78rem',
            alignItems: 'center',
          }}
        >
          <span>🟣 Com Saudação Base ({withHook.contactsReached})</span>
          <span>🔵 Disparo Direto ({direct.contactsReached})</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {rows.map((r) => {
          const maxVal = Math.max(r.hookRatio, r.directRatio, 0.01);
          const hookPct = Math.min((r.hookRatio / maxVal) * 100, 100);
          const directPct = Math.min((r.directRatio / maxVal) * 100, 100);
          return (
            <div
              key={r.label}
              style={{
                padding: '0.85rem 1rem',
                borderRadius: '12px',
                background: 'var(--bg-tertiary)',
                border: '1px solid var(--border)',
              }}
            >
              <div
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  marginBottom: '0.55rem',
                }}
              >
                {r.label}
              </div>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.76rem',
                      color: 'var(--text-secondary)',
                      marginBottom: '0.2rem',
                    }}
                  >
                    <span>Saudação Base (2 etapas)</span>
                    <strong style={{ color: '#a855f7' }}>{r.hookVal}</strong>
                  </div>
                  <div className="progress-container" style={{ height: '7px' }}>
                    <div
                      className="progress-bar"
                      style={{
                        width: `${hookPct}%`,
                        backgroundColor: '#a855f7',
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.76rem',
                      color: 'var(--text-secondary)',
                      marginBottom: '0.2rem',
                    }}
                  >
                    <span>Disparo Direto</span>
                    <strong style={{ color: '#3b82f6' }}>{r.directVal}</strong>
                  </div>
                  <div className="progress-container" style={{ height: '7px' }}>
                    <div
                      className="progress-bar"
                      style={{
                        width: `${directPct}%`,
                        backgroundColor: '#3b82f6',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HourlyPerformanceCard({
  hourlyPerformance,
}: {
  hourlyPerformance: HourlyPerformancePoint[];
}) {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const activeHours = hourlyPerformance.filter(
    (h) => h.sent > 0 || h.hookSent > 0 || (h.hour >= 7 && h.hour <= 22)
  );
  const maxRate = Math.max(...activeHours.map((h) => h.replyRate), 0.05);
  const bestHour = [...hourlyPerformance]
    .filter((h) => Math.max(h.sent, h.hookSent) >= 5 && h.replies > 0)
    .sort((a, b) => b.replyRate - a.replyRate)[0];

  return (
    <div className="card-glass" style={{ padding: '1.5rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.25rem',
        }}
      >
        <div>
          <h3
            style={{
              fontSize: '1.1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <Clock size={18} style={{ color: 'var(--primary)' }} />
            Taxa de Resposta por Horário do Envio (Brasília)
          </h3>
          <p
            style={{
              fontSize: '0.8rem',
              color: 'var(--text-muted)',
              marginTop: '0.2rem',
            }}
          >
            Descubra em quais horários seus contatos respondem mais.
          </p>
        </div>
        {bestHour && (
          <span className="badge badge-success">
            🏆 Melhor janela: {bestHour.label} ({formatPct(bestHour.replyRate)}{' '}
            · {bestHour.replies} resp.)
          </span>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${activeHours.length}, minmax(22px, 1fr))`,
          gap: '0.4rem',
          alignItems: 'end',
          height: '165px',
          paddingTop: '1.5rem',
        }}
      >
        {activeHours.map((h) => {
          const volume = Math.max(h.sent, h.hookSent);
          const barHeightPct =
            volume > 0
              ? Math.max((h.replyRate / maxRate) * 100, h.replies > 0 ? 14 : 6)
              : 3;
          const isBest = bestHour?.hour === h.hour;
          const isHovered = hoveredHour === h.hour;
          return (
            <div
              key={h.hour}
              onMouseEnter={() => setHoveredHour(h.hour)}
              onMouseLeave={() => setHoveredHour(null)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                height: '100%',
                justifyContent: 'flex-end',
                position: 'relative',
              }}
              title={`${h.label}: ${h.replies} respostas / ${volume} envios (${formatPct(h.replyRate)})`}
            >
              {isHovered && (
                <div
                  style={{
                    position: 'absolute',
                    top: '-18px',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    padding: '0.15rem 0.35rem',
                    whiteSpace: 'nowrap',
                    zIndex: 5,
                  }}
                >
                  {formatPct(h.replyRate)} ({h.replies}/{volume})
                </div>
              )}
              <div
                style={{
                  width: '100%',
                  maxWidth: '28px',
                  height: `${barHeightPct}%`,
                  borderRadius: '6px 6px 2px 2px',
                  background: isBest
                    ? 'var(--success)'
                    : h.replies > 0
                      ? 'var(--primary)'
                      : 'var(--bg-tertiary)',
                  opacity: volume === 0 ? 0.35 : isHovered ? 1 : 0.85,
                  transition: 'all 0.15s ease',
                }}
              />
              <span
                style={{
                  fontSize: '0.68rem',
                  color: isBest ? 'var(--success)' : 'var(--text-muted)',
                  fontWeight: isBest ? 700 : 400,
                  marginTop: '0.35rem',
                }}
              >
                {h.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
