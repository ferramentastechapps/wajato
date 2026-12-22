'use client';

import React, { useState } from 'react';
import { Activity, Clock, Flame, Globe, Snowflake } from 'lucide-react';
import type { Instance } from './connections-types';
import {
  getEffectiveWarmupPct,
  isInstanceMatured,
} from './connections-filters';

function getWarmupPhaseLabel(inst: Instance, matured: boolean): string {
  if (matured) return '🛡️ Fase 3: Maturado';
  if (inst.warmupStage === 'EXPANSION') return '🚀 Fase 2: Expansão';
  if (inst.activeWarmupType !== 'NONE' || getEffectiveWarmupPct(inst) > 0) {
    return '🌱 Fase 1: Fundação';
  }
  return 'Sem ciclo ativo';
}

export function InstanceMetricCards({
  inst,
  actionLoading,
  onUpdateProxy,
}: {
  inst: Instance;
  actionLoading: string | null;
  onUpdateProxy: (name: string, rawProxy: string) => Promise<boolean>;
}) {
  const [editingProxy, setEditingProxy] = useState(false);
  const [editProxyValue, setEditProxyValue] = useState('');

  const matured = isInstanceMatured(inst);
  const isWarming = !matured && inst.activeWarmupType !== 'NONE';
  const health = inst.healthScore || 0;
  const healthColor =
    health >= 70 ? '#10b981' : health >= 40 ? '#f59e0b' : '#ef4444';

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '0.4rem',
        marginTop: '0.15rem',
      }}
    >
      <div
        style={{
          padding: '0.4rem 0.6rem',
          background: inst.proxy
            ? 'rgba(16,185,129,0.06)'
            : 'rgba(239,68,68,0.06)',
          borderRadius: '6px',
          border: `1px solid ${inst.proxy ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)'}`,
          fontSize: '0.65rem',
        }}
      >
        {editingProxy ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <input
              type="text"
              value={editProxyValue}
              onChange={(e) => setEditProxyValue(e.target.value)}
              placeholder="http://user:pass@host:port"
              style={{
                background: 'rgba(0,0,0,0.3)',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: 4,
                color: 'white',
                fontSize: '0.68rem',
                padding: '3px 4px',
                width: '100%',
                outline: 'none',
              }}
            />
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                onClick={async () => {
                  const ok = await onUpdateProxy(inst.name, editProxyValue);
                  if (ok) setEditingProxy(false);
                }}
                disabled={actionLoading === inst.name}
                style={{
                  flex: 1,
                  background: '#10b981',
                  border: 'none',
                  color: '#111b21',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  borderRadius: 4,
                  padding: '2px 4px',
                  cursor: 'pointer',
                }}
              >
                {actionLoading === inst.name ? '...' : 'OK'}
              </button>
              <button
                type="button"
                onClick={() => setEditingProxy(false)}
                style={{
                  flex: 1,
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  color: 'white',
                  fontSize: '0.65rem',
                  fontWeight: 600,
                  borderRadius: 4,
                  padding: '2px 4px',
                  cursor: 'pointer',
                }}
              >
                Canc
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              style={{
                color: inst.proxy ? '#10b981' : '#ef4444',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                justifyContent: 'space-between',
              }}
            >
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '3px' }}
              >
                <Globe size={10} />
                {inst.proxy ? '✓ Proxy' : '✗ Sem Proxy'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingProxy(true);
                  setEditProxyValue(inst.proxy || '');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#10b981',
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  textDecoration: 'underline',
                  padding: 0,
                }}
              >
                Alt
              </button>
            </div>
            {inst.proxy && (
              <div
                style={{
                  color: 'rgba(255,255,255,0.3)',
                  marginTop: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={inst.proxy}
              >
                {inst.proxy.includes('@')
                  ? inst.proxy.split('@')[1]
                  : inst.proxy}
              </div>
            )}
          </>
        )}
      </div>

      <div
        style={{
          padding: '0.4rem 0.6rem',
          background: `${healthColor}0F`,
          borderRadius: '6px',
          border: `1px solid ${healthColor}1F`,
          fontSize: '0.65rem',
        }}
      >
        <div
          style={{
            color: healthColor,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '3px',
          }}
        >
          <Activity size={10} />
          Saúde: {inst.healthScore ?? 0}%
        </div>
        <div style={{ color: 'rgba(255,255,255,0.3)', marginTop: 1 }}>
          {health >= 70
            ? 'Excelente'
            : health >= 40
              ? 'Degradada'
              : 'Crítica — pause!'}
        </div>
      </div>

      <div
        style={{
          padding: '0.4rem 0.6rem',
          background: matured
            ? 'rgba(16,185,129,0.06)'
            : isWarming
              ? 'rgba(245,158,11,0.06)'
              : 'rgba(100,116,139,0.06)',
          borderRadius: '6px',
          border: `1px solid ${
            matured
              ? 'rgba(16,185,129,0.15)'
              : isWarming
                ? 'rgba(245,158,11,0.12)'
                : 'rgba(100,116,139,0.12)'
          }`,
          fontSize: '0.65rem',
        }}
      >
        <div
          style={{
            color: matured ? '#10b981' : isWarming ? '#f59e0b' : '#64748b',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '3px',
          }}
        >
          {matured ? (
            <Flame size={10} color="#10b981" />
          ) : isWarming ? (
            <Flame size={10} />
          ) : (
            <Snowflake size={10} />
          )}
          {matured
            ? '🔥 Aquecido (Pronto)'
            : inst.activeWarmupType === 'SINGLE'
              ? '🔥 Aquecendo'
              : inst.activeWarmupType === 'POOL'
                ? '👥 Pool Ativo'
                : '🧊 Chip Frio'}
        </div>
        <div style={{ color: 'rgba(255,255,255,0.45)', marginTop: 1 }}>
          {getWarmupPhaseLabel(inst, matured)}
        </div>
      </div>

      <div
        style={{
          padding: '0.4rem 0.6rem',
          background: inst.isInCooldown
            ? 'rgba(59,130,246,0.06)'
            : 'rgba(100,116,139,0.06)',
          borderRadius: '6px',
          border: `1px solid ${inst.isInCooldown ? 'rgba(59,130,246,0.12)' : 'rgba(100,116,139,0.12)'}`,
          fontSize: '0.65rem',
        }}
      >
        <div
          style={{
            color: inst.isInCooldown ? '#3b82f6' : '#64748b',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '3px',
          }}
        >
          <Clock size={10} />
          {inst.isInCooldown ? '⏸️ Em Descanso' : 'Último Envio'}
        </div>
        <div style={{ color: 'rgba(255,255,255,0.3)', marginTop: 1 }}>
          {inst.lastMessageAt
            ? new Date(inst.lastMessageAt).toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Nenhum'}
        </div>
      </div>
    </div>
  );
}
