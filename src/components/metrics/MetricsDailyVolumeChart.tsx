import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { DailyMetric } from '@/components/metrics/metrics-types';

export function MetricsDailyVolumeChart({
  dailyHistory,
}: {
  dailyHistory: DailyMetric[];
}) {
  const [activePoint, setActivePoint] = useState<number | null>(null);

  const chartHeight = 150;
  const chartWidth = 500;
  const chartPadding = { top: 15, right: 15, bottom: 25, left: 35 };

  const maxMsgCount = Math.max(
    ...dailyHistory.map((d) => d.sent + d.delivered + d.read + d.failed),
    10
  );

  const getCoordinates = (index: number, count: number) => {
    const x =
      chartPadding.left +
      (index / (dailyHistory.length - 1 || 1)) *
        (chartWidth - chartPadding.left - chartPadding.right);
    const y =
      chartHeight -
      chartPadding.bottom -
      (count / maxMsgCount) *
        (chartHeight - chartPadding.top - chartPadding.bottom);
    return { x, y };
  };

  const points = dailyHistory.map((d, index) =>
    getCoordinates(index, d.sent + d.delivered + d.read)
  );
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
      ? `${pathD} L ${points[points.length - 1].x} ${chartHeight - chartPadding.bottom} L ${points[0].x} ${chartHeight - chartPadding.bottom} Z`
      : '';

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
        Volume de Envios nos Últimos 7 Dias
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

          {points.map((p, idx) => (
            <g key={idx}>
              <circle
                cx={p.x}
                cy={p.y}
                r={activePoint === idx ? '5.5' : '4'}
                fill={activePoint === idx ? '#3b82f6' : '#121318'}
                stroke="#3b82f6"
                strokeWidth="2"
              />
              <text
                x={p.x}
                y={chartHeight - 6}
                fill="#6b7280"
                fontSize="8"
                textAnchor="middle"
              >
                {new Date(dailyHistory[idx].date).toLocaleDateString('pt-BR', {
                  day: 'numeric',
                  month: 'short',
                })}
              </text>
              <circle
                cx={p.x}
                cy={p.y}
                r="16"
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setActivePoint(idx)}
                onMouseLeave={() => setActivePoint(null)}
                onClick={() => setActivePoint(activePoint === idx ? null : idx)}
              />
            </g>
          ))}

          {activePoint !== null &&
            points[activePoint] &&
            (() => {
              const d = dailyHistory[activePoint];
              const p = points[activePoint];
              const total = d.sent + d.delivered + d.read;
              const fmt = (n: number) => n.toLocaleString('pt-BR');
              const tipW = 152;
              const tipH = 56;
              const tipX = Math.min(
                Math.max(p.x - tipW / 2, 2),
                chartWidth - tipW - 2
              );
              const tipY = p.y - tipH - 10 >= 0 ? p.y - tipH - 10 : p.y + 12;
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
                  <text
                    x={tipX + 9}
                    y={tipY + 14}
                    fill="#9ca3af"
                    fontSize="8.5"
                  >
                    {new Date(d.date).toLocaleDateString('pt-BR', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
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
                  <text
                    x={tipX + 9}
                    y={tipY + 39}
                    fill="#d1d5db"
                    fontSize="8.5"
                  >
                    {`Entregues: ${fmt(d.delivered)} • Lidas: ${fmt(d.read)}`}
                  </text>
                  <text
                    x={tipX + 9}
                    y={tipY + 50}
                    fill="#d1d5db"
                    fontSize="8.5"
                  >
                    {`Enviadas: ${fmt(d.sent)} • Falhas: ${fmt(d.failed)}`}
                  </text>
                </g>
              );
            })()}
        </svg>
      </div>
    </div>
  );
}
