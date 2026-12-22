'use client';

import React from 'react';
import { AlertTriangle, Flame } from 'lucide-react';
import { isInstanceMatured } from './connections-filters';
import type { CompanyOption, Instance } from './connections-types';

function ChipToggleCard({
  active,
  activeColor,
  bgActive,
  borderActive,
  title,
  subtitle,
  subtitleColor,
  isSaving,
  tooltip,
  onToggle,
}: {
  active: boolean;
  activeColor: string;
  bgActive: string;
  borderActive: string;
  title: React.ReactNode;
  subtitle: string;
  subtitleColor: string;
  isSaving?: boolean;
  tooltip: string;
  onToggle: () => void;
}) {
  return (
    <div
      style={{
        padding: '0.6rem 0.8rem',
        background: active ? bgActive : 'rgba(100,116,139,0.06)',
        border: `1px solid ${active ? borderActive : 'rgba(100,116,139,0.12)'}`,
        borderRadius: '8px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.5rem',
        transition: 'all 0.3s ease',
      }}
    >
      <div style={{ flex: 1 }}>
        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            color: active ? activeColor : 'rgba(255,255,255,0.55)',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            marginBottom: '2px',
          }}
        >
          {title}
          {isSaving && (
            <span style={{ fontSize: '0.6rem', color: '#94a3b8' }}>
              Salvando...
            </span>
          )}
        </div>
        <div style={{ fontSize: '0.62rem', color: subtitleColor }}>
          {subtitle}
        </div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        disabled={isSaving}
        title={tooltip}
        style={{
          position: 'relative',
          width: '40px',
          height: '22px',
          borderRadius: '11px',
          border: 'none',
          cursor: isSaving ? 'not-allowed' : 'pointer',
          background: active ? activeColor : 'rgba(255,255,255,0.15)',
          transition: 'background 0.3s ease',
          padding: 0,
          flexShrink: 0,
          opacity: isSaving ? 0.6 : 1,
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: '3px',
            left: active ? '21px' : '3px',
            width: '16px',
            height: '16px',
            borderRadius: '50%',
            background: 'white',
            transition: 'left 0.3s ease',
            boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
            display: 'block',
          }}
        />
      </button>
    </div>
  );
}

export function InstanceTogglesSection({
  inst,
  companies,
  savingCompany,
  allowCampaignsOverride,
  savingAllowCampaigns,
  isOfficialOverride,
  savingIsOfficial,
  autoWarmupOverride,
  savingAutoWarmup,
  onToggleAllowCampaigns,
  onToggleIsOfficial,
  onToggleAutoWarmup,
  onUpdateCompany,
}: {
  inst: Instance;
  companies: CompanyOption[];
  savingCompany: boolean;
  allowCampaignsOverride?: boolean;
  savingAllowCampaigns: boolean;
  isOfficialOverride?: boolean;
  savingIsOfficial: boolean;
  autoWarmupOverride?: boolean;
  savingAutoWarmup: boolean;
  onToggleAllowCampaigns: (next: boolean) => void;
  onToggleIsOfficial: (next: boolean) => void;
  onToggleAutoWarmup: (next: boolean) => void;
  onUpdateCompany: (companyId: string) => void;
}) {
  const canDispatch = allowCampaignsOverride ?? inst.allowCampaigns ?? false;
  const isWarm = isInstanceMatured(inst);
  const isOfficial = isOfficialOverride ?? inst.isOfficial ?? false;
  const autoWarmup = autoWarmupOverride ?? inst.autoWarmup ?? false;
  const chipAlerts = inst.alerts || [];

  return (
    <>
      <ChipToggleCard
        active={canDispatch}
        activeColor="#3b82f6"
        bgActive="rgba(59, 130, 246,0.06)"
        borderActive="rgba(59, 130, 246,0.2)"
        title={
          <>
            <span style={{ fontSize: '0.85rem' }}>
              {canDispatch ? '✅' : '🚫'}
            </span>
            {canDispatch ? 'Permitido em Disparos' : 'Bloqueado para Disparos'}
          </>
        }
        subtitle={
          canDispatch && isWarm
            ? '✓ Chip maturado — pronto para campanhas'
            : canDispatch
              ? '🔴 Atenção: chip ativo em disparo sem maturação completa!'
              : !isWarm
                ? '⚠️ Chip não maturado — risco de ban se ativar'
                : 'Clique para liberar para campanhas'
        }
        subtitleColor={
          canDispatch && isWarm
            ? '#3b82f6'
            : canDispatch
              ? '#ef4444'
              : '#f59e0b'
        }
        isSaving={savingAllowCampaigns}
        tooltip={
          canDispatch
            ? 'Clique para bloquear este chip em disparos'
            : 'Clique para permitir este chip em disparos'
        }
        onToggle={() => onToggleAllowCampaigns(!canDispatch)}
      />

      <ChipToggleCard
        active={isOfficial}
        activeColor="#f5c518"
        bgActive="rgba(245,197,24,0.06)"
        borderActive="rgba(245,197,24,0.25)"
        title={
          <>
            <span style={{ fontSize: '0.85rem' }}>⭐</span>
            {isOfficial ? 'Instância Oficial' : 'Não é a Oficial'}
          </>
        }
        subtitle={
          isOfficial
            ? '✓ As mensagens de assinatura dos clientes saem por este número'
            : 'Marque para as mensagens de assinatura saírem por este número'
        }
        subtitleColor="#94a3b8"
        isSaving={savingIsOfficial}
        tooltip={
          isOfficial
            ? 'Clique para desmarcar esta instância como oficial da empresa'
            : 'Clique para marcar esta instância como oficial da empresa (desmarca a anterior)'
        }
        onToggle={() => onToggleIsOfficial(!isOfficial)}
      />

      <ChipToggleCard
        active={autoWarmup}
        activeColor="#fb923c"
        bgActive="rgba(251,146,60,0.06)"
        borderActive="rgba(251,146,60,0.2)"
        title={
          <>
            <Flame
              size={13}
              style={{
                color: autoWarmup ? '#fb923c' : 'rgba(255,255,255,0.4)',
              }}
            />
            {autoWarmup
              ? 'Auto-Aquecimento Ativo'
              : 'Auto-Aquecimento Desligado'}
          </>
        }
        subtitle={
          autoWarmup
            ? '✓ Inicia campanha de aquecimento automaticamente ao conectar'
            : 'Você terá que criar campanhas de aquecimento manualmente'
        }
        subtitleColor="#9ca3af"
        isSaving={savingAutoWarmup}
        tooltip={
          autoWarmup ? 'Desativar auto-aquecimento' : 'Ativar auto-aquecimento'
        }
        onToggle={() => onToggleAutoWarmup(!autoWarmup)}
      />

      <div
        style={{
          padding: '0.6rem 0.8rem',
          background: 'rgba(59,130,246,0.05)',
          border: '1px solid rgba(59,130,246,0.15)',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
        }}
      >
        <div style={{ flex: 1 }}>
          <div
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              color: 'rgba(255,255,255,0.75)',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              marginBottom: '2px',
            }}
          >
            <span style={{ fontSize: '0.85rem' }}>🏢</span>
            Empresa vinculada
            {savingCompany && (
              <span style={{ fontSize: '0.6rem', color: '#94a3b8' }}>
                Salvando...
              </span>
            )}
          </div>
          <div style={{ fontSize: '0.62rem', color: '#9ca3af' }}>
            O agente do chatbot responde neste chip conforme esta empresa
          </div>
        </div>
        <select
          className="form-control"
          style={{ fontSize: '0.75rem', maxWidth: '180px', height: '30px' }}
          value={inst.companyId || ''}
          disabled={savingCompany}
          onChange={(e) => onUpdateCompany(e.target.value)}
          title="Empresa vinculada a este chip"
        >
          <option value="">Sem empresa (config global)</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {chipAlerts.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.25rem',
            marginTop: '0.2rem',
          }}
        >
          {chipAlerts.slice(0, 3).map((alert, i) => {
            const ac =
              alert.severity === 'HIGH'
                ? '#ef4444'
                : alert.severity === 'MEDIUM'
                  ? '#f59e0b'
                  : '#3b82f6';
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.3rem 0.5rem',
                  background: `${ac}08`,
                  borderLeft: `2px solid ${ac}`,
                  borderRadius: '4px',
                  fontSize: '0.65rem',
                  color: 'rgba(255,255,255,0.55)',
                }}
              >
                <AlertTriangle size={10} color={ac} />
                {alert.message}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
