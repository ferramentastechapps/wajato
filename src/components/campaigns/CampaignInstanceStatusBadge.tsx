import React from 'react';
import type { CampaignInstanceOption } from './campaigns-types';

export function CampaignInstanceStatusBadge({
  inst,
}: {
  inst: CampaignInstanceOption;
}) {
  const isConnected = inst.status === 'CONNECTED';
  const isMatured = inst.isMatured || (inst.warmupProgress ?? 0) >= 100;
  const isWarming =
    !isMatured &&
    (inst.activeWarmupType === 'SINGLE' || inst.activeWarmupType === 'POOL');

  if (!isConnected) {
    return (
      <span
        style={{
          fontSize: '0.65rem',
          color: '#ef4444',
          background: 'rgba(239,68,68,0.12)',
          padding: '0.1rem 0.4rem',
          borderRadius: '4px',
        }}
      >
        🔴 Desconectado
      </span>
    );
  }
  if (!inst.allowCampaigns) {
    return (
      <span
        style={{
          fontSize: '0.65rem',
          color: '#94a3b8',
          background: 'rgba(255,255,255,0.06)',
          padding: '0.1rem 0.4rem',
          borderRadius: '4px',
        }}
        title="Desativado para disparos na tela de conexões"
      >
        🚫 Bloqueado para Disparo
      </span>
    );
  }
  if (isMatured) {
    return (
      <span
        style={{
          fontSize: '0.65rem',
          color: '#22c55e',
          background: 'rgba(34,197,94,0.12)',
          padding: '0.1rem 0.4rem',
          borderRadius: '4px',
          fontWeight: 700,
        }}
      >
        🟢 100% Maturado (Pronto)
      </span>
    );
  }
  if (isWarming) {
    return (
      <span
        style={{
          fontSize: '0.65rem',
          color: '#eab308',
          background: 'rgba(234,179,8,0.12)',
          padding: '0.1rem 0.4rem',
          borderRadius: '4px',
          fontWeight: 700,
        }}
        title="Em fase de aquecimento"
      >
        ⚠️ Em Aquecimento ({inst.warmupProgress || 0}%)
      </span>
    );
  }
  return (
    <span
      style={{
        fontSize: '0.65rem',
        color: '#94a3b8',
        background: 'rgba(255,255,255,0.06)',
        padding: '0.1rem 0.4rem',
        borderRadius: '4px',
      }}
    >
      ⚪ Sem Aquecimento
    </span>
  );
}
