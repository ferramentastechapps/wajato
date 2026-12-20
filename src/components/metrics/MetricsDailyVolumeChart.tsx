import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import type { AnalyticsPeriod } from '@/lib/analytics/periods';
import { DailyMetric } from '@/components/metrics/metrics-types';

function parseMetricDay(dateStr: string): Date {
  // Usa meio-dia UTC para evitar que "YYYY-MM-DD" recue para o dia anterior em fusos UTC-3
  return new Date(`${dateStr}T12:00:00Z`);
}

function formatPointHeading(day: DailyMetric): string {
  const formattedDay = parseMetricDay(day.date).toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  if (day.label && day.label.endsWith('h')) {
    return `Hoje às ${day.label}`;
  }
  if (day.label) return day.label;
  return formattedDay;
}

function formatAxisLabel(day: DailyMetric): string {
  if (day.label) return day.label;
  return parseMetricDay(day.date).toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: 'numeric',
    month: 'short',
  });
}

function getChartTitle(period: AnalyticsPeriod): string {
  switch (period) {
    case '1':
      return 'Volume de Envios Hoje (por Hora)';
    case '7':
      return 'Volume de Envios nos Últimos 7 Dias';
    case '30':
      return 'Volume de Envios nos Últimos 30 Dias';
    case '90':
      return 'Volume de Envios nos Últimos 90 Dias';
    case '365':
      return 'Volume de Envios no Último Ano (por Mês)';
    default:
      return 'Volume de Envios (Últimos 12 Meses)';
  }
}

function VolumeChartTooltip({
  day,
  point,
  chartWidth,
}: {
  day: DailyMetric;
  point: { x: number; y: number };
  chartWidth: number;
}) {
  const total = day.sent + day.delivered + day.read;
  const fmt = (n: number) => n.toLocaleString('pt-BR');
  const tipW = 152;
  const tipH = 56;
  const tipX = Math.min(Math.max(point.x - tipW / 2, 2), chartWidth - tipW - 2);
  const tipY = point.y - tipH - 10 >= 0 ? point.y - tipH - 10 : point.y + 12;

  return (
    <g pointerEvents="none">
      <rect
        x={tipX}
        y={tipY}
        width={tipW}
        height={tipH}
        rx="6"
        fill="#17181d"
        stroke="rgba(255,255,255,0.14)"
      />
      <text x={tipX + 9} y={tipY + 14} fill="#9ca3af" fontSize="8.5">
        {formatPointHeading(day)}
      </text>
      <text
        x={tipX + 9}
        y={tipY + 27}
        fill="#ffffff"
        fontSize="10"
        fontWeight="700"
      >
        {fmt(total)} envios
      </text>
      <text x={tipX + 9} y={tipY + 39} fill="#d1d5db" fontSize="8.5">
        {`Entregues: ${fmt(day.delivered)} • Lidas: ${fmt(day.read)}`}
      </text>
      <text x={tipX + 9} y={tipY + 50} fill="#d1d5db" fontSize="8.5">
        {`Enviadas: ${fmt(day.sent)} • Falhas: ${fmt(day.failed)}`}
      </text>
    </g>
  );
}

const CHART_HEIGHT = 150;
const CHART_WIDTH = 500;
const CHART_PADDING = { top: 15, right: 15, bottom: 25, left: 35 };

function buildChartGeometry(dailyHistory: DailyMetric[]) {
  const maxMsgCount = Math.max(
    ...dailyHistory.map((d) => d.sent + d.delivered + d.read + d.failed),
    10
  );
  const points = dailyHistory.map((d, index) => {
    const count = d.sent + d.delivered + d.read;
    const x =
      CHART_PADDING.left +
      (index / (dailyHistory.length - 1 || 1)) *
        (CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right);
    const y =
      CHART_HEIGHT -
      CHART_PADDING.bottom -
      (count / maxMsgCount) *
        (CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom);
    return { x, y };
  });
  const pathD =
    points.length > 0
      ? `M ${points[0].x} ${points[0].y} ` +
        points
          .slice(1)
          .map((p) => `L ${p.x} ${p.y}`)
          .join(' ')
      : '';
  const areaD =
    points.length > 0
      ? `${pathD} L ${points[points.length - 1].x} ${CHART_HEIGHT - CHART_PADDING.bottom} L ${points[0].x} ${CHART_HEIGHT - CHART_PADDING.bottom} Z`
      : '';
  return { maxMsgCount, points, pathD, areaD };
}

export function MetricsDailyVolumeChart({
  dailyHistory,
  period = '7',
}: {
  dailyHistory: DailyMetric[];
  period?: AnalyticsPeriod;
}) {
  const [activePoint, setActivePoint] = useState<number | null>(null);
  const chartHeight = CHART_HEIGHT;
  const chartWidth = CHART_WIDTH;
  const chartPadding = CHART_PADDING;
  const { maxMsgCount, points, pathD, areaD } =
    buildChartGeometry(dailyHistory);
  const labelStep =
    dailyHistory.length > 12 ? Math.ceil(dailyHistory.length / 8) : 1;
  const baseRadius = dailyHistory.length > 35 ? 2.2 : 4;

  return (
    <div
      className="card-glass"
      style={{ marginBottom: '2.5rem', padding: '1.75rem' }}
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
        <BarChart3 size={18} style={{ color: '#3b82f6' }} />
        {getChartTitle(period)}
      </h3>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            overflow: 'visible',
          }}
        >
          <defs>
            <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((p, idx) => {
            const y =
              chartPadding.top +
              p * (chartHeight - chartPadding.top - chartPadding.bottom);
            const val = Math.round(maxMsgCount * (1 - p));
            return (
              <g key={idx}>
                <line
                  x1={chartPadding.left}
                  y1={y}
                  x2={chartWidth - chartPadding.right}
                  y2={y}
                  stroke="rgba(255,255,255,0.05)"
                  strokeDasharray="4 4"
                />
                <text
                  x={chartPadding.left - 8}
                  y={y + 4}
                  fill="#6b7280"
                  fontSize="9"
                  textAnchor="end"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {areaD && <path d={areaD} fill="url(#chartGrad)" />}
          {pathD && (
            <path
              d={pathD}
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {points.map((p, idx) => {
            const showLabel =
              idx % labelStep === 0 || idx === points.length - 1;
            return (
              <g key={idx}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={activePoint === idx ? '5.5' : String(baseRadius)}
                  fill={activePoint === idx ? '#3b82f6' : '#121318'}
                  stroke="#3b82f6"
                  strokeWidth={dailyHistory.length > 35 ? '1.5' : '2'}
                />
                {showLabel && (
                  <text
                    x={p.x}
                    y={chartHeight - 6}
                    fill="#6b7280"
                    fontSize="8"
                    textAnchor="middle"
                  >
                    {formatAxisLabel(dailyHistory[idx])}
                  </text>
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="14"
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setActivePoint(idx)}
                  onMouseLeave={() => setActivePoint(null)}
                  onClick={() =>
                    setActivePoint(activePoint === idx ? null : idx)
                  }
                />
              </g>
            );
          })}

          {activePoint !== null && points[activePoint] && (
            <VolumeChartTooltip
              day={dailyHistory[activePoint]}
              point={points[activePoint]}
              chartWidth={chartWidth}
            />
          )}
        </svg>
      </div>
    </div>
  );
}
