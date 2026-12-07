import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { CampaignInstanceOption } from './campaigns-types';
import { CampaignInstanceStatusBadge } from './CampaignInstanceStatusBadge';

interface CampaignInstancesSelectorProps {
  instanceMode: 'AUTO_MATURE' | 'SPECIFIC';
  onInstanceModeChange: (mode: 'AUTO_MATURE' | 'SPECIFIC') => void;
  instances: CampaignInstanceOption[];
  selectedInstances: string[];
  onToggleInstance: (name: string) => void;
}

export function CampaignInstancesSelector({
  instanceMode,
  onInstanceModeChange,
  instances,
  selectedInstances,
  onToggleInstance,
}: CampaignInstancesSelectorProps) {
  const hasWarmingSelected = selectedInstances.some((name) => {
    const inst = instances.find((i) => i.name === name);
    const isMatured = inst?.isMatured || (inst?.warmupProgress ?? 0) >= 100;
    return (
      !isMatured &&
      (inst?.activeWarmupType === 'SINGLE' || inst?.activeWarmupType === 'POOL')
    );
  });

  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.05)',
        borderRadius: '10px',
        padding: '1.2rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.05)',
          paddingBottom: '0.5rem',
        }}
      >
        <div
          style={{
            fontSize: '0.88rem',
            fontWeight: 700,
            color: '#f1f5f9',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          📱 Chip / Instâncias de Envio
        </div>
        <span
          style={{
            fontSize: '0.7rem',
            color: '#22c55e',
            background: 'rgba(34,197,94,0.1)',
            padding: '0.15rem 0.5rem',
            borderRadius: '999px',
            fontWeight: 600,
          }}
        >
          🛡️ Chips em Aquecimento Protegidos
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.6rem',
        }}
      >
        <div
          onClick={() => onInstanceModeChange('AUTO_MATURE')}
          style={{
            padding: '0.75rem',
            borderRadius: '8px',
            border:
              instanceMode === 'AUTO_MATURE'
                ? '1.5px solid #3b82f6'
                : '1px solid var(--border)',
            background:
              instanceMode === 'AUTO_MATURE'
                ? 'rgba(59, 130, 246,0.08)'
                : 'rgba(255,255,255,0.02)',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontWeight: 700,
              color: instanceMode === 'AUTO_MATURE' ? '#3b82f6' : '#e2e8f0',
              fontSize: '0.8rem',
            }}
          >
            ⚡ Rotação Automática (Recomendado)
          </div>
          <p
            style={{
              fontSize: '0.68rem',
              color: '#94a3b8',
              margin: '0.3rem 0 0 0',
              lineHeight: 1.35,
            }}
          >
            Dispara apenas usando chips <strong>100% maturados</strong>. Chips
            que ainda estão aquecendo são ignorados para evitar ban.
          </p>
        </div>

        <div
          onClick={() => onInstanceModeChange('SPECIFIC')}
          style={{
            padding: '0.75rem',
            borderRadius: '8px',
            border:
              instanceMode === 'SPECIFIC'
                ? '1.5px solid #38bdf8'
                : '1px solid var(--border)',
            background:
              instanceMode === 'SPECIFIC'
                ? 'rgba(56,189,248,0.08)'
                : 'rgba(255,255,255,0.02)',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontWeight: 700,
              color: instanceMode === 'SPECIFIC' ? '#38bdf8' : '#e2e8f0',
              fontSize: '0.8rem',
            }}
          >
            🎯 Escolher Chip(s) Específico(s)
          </div>
          <p
            style={{
              fontSize: '0.68rem',
              color: '#94a3b8',
              margin: '0.3rem 0 0 0',
              lineHeight: 1.35,
            }}
          >
            Selecione manualmente qual(is) instância(s) quer usar exclusivamente
            nesta campanha.
          </p>
        </div>
      </div>

      {instanceMode === 'SPECIFIC' && (
        <div
          style={{
            marginTop: '0.4rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            animation: 'wa-fadeUp 0.15s ease',
          }}
        >
          <div
            style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}
          >
            Selecione os chips para esta campanha:
          </div>

          {instances.length === 0 ? (
            <div
              style={{
                padding: '0.75rem',
                fontSize: '0.75rem',
                color: '#9ca3af',
                textAlign: 'center',
                background: 'rgba(255,255,255,0.02)',
                borderRadius: '6px',
              }}
            >
              Nenhuma instância cadastrada. O sistema usará a sessão padrão.
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.4rem',
                maxHeight: '180px',
                overflowY: 'auto',
              }}
            >
              {instances.map((inst) => {
                const isSelected = selectedInstances.includes(inst.name);
                return (
                  <div
                    key={inst.name}
                    onClick={() => onToggleInstance(inst.name)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.55rem 0.8rem',
                      borderRadius: '6px',
                      border: isSelected
                        ? '1px solid #38bdf8'
                        : '1px solid rgba(255,255,255,0.06)',
                      background: isSelected
                        ? 'rgba(56,189,248,0.12)'
                        : 'rgba(0,0,0,0.2)',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.6rem',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        style={{ accentColor: '#38bdf8', cursor: 'pointer' }}
                      />
                      <div
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          color: '#f8fafc',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        {inst.name}
                        {inst.phone && (
                          <span
                            style={{
                              fontSize: '0.7rem',
                              color: '#94a3b8',
                              fontWeight: 400,
                            }}
                          >
                            ({inst.phone})
                          </span>
                        )}
                      </div>
                    </div>

                    <CampaignInstanceStatusBadge inst={inst} />
                  </div>
                );
              })}
            </div>
          )}

          {hasWarmingSelected && (
            <div
              style={{
                padding: '0.5rem 0.75rem',
                borderRadius: '6px',
                background: 'rgba(234,179,8,0.1)',
                border: '1px solid rgba(234,179,8,0.3)',
                color: '#fde047',
                fontSize: '0.72rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <AlertCircle size={14} style={{ flexShrink: 0 }} />
              <span>
                <strong>Aviso Anti-Ban:</strong> Você selecionou um chip em
                aquecimento ativo. Recomendamos usar apenas chips 100% maturados
                para campanhas frias.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
