'use client';

import React from 'react';
import {
  AlertTriangle,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wifi,
} from 'lucide-react';
import type { Instance } from './connections-types';
import { sortProtectionAlerts } from './alert-modal-helpers';
import { ProtectionAlertsList } from './ProtectionAlertsList';
import { ProtectionGuidePanel } from './ProtectionGuidePanel';

export function ProtectionOverview({
  instances,
  onRefreshInstances,
}: {
  instances: Instance[];
  onRefreshInstances?: () => Promise<void>;
}) {
  const total = instances.length;
  const connected = instances.filter((i) => i.status === 'CONNECTED').length;
  const avgProtection =
    total > 0
      ? Math.round(
          instances.reduce((acc, i) => acc + (i.protectionScore || 0), 0) /
            total
        )
      : 0;
  const totalAlerts = instances.reduce(
    (acc, i) => acc + (i.alerts?.length || 0),
    0
  );
  const highAlerts = instances.reduce(
    (acc, i) =>
      acc + (i.alerts?.filter((a) => a.severity === 'HIGH').length || 0),
    0
  );

  const globalProtectionColor =
    avgProtection >= 80
      ? '#10b981'
      : avgProtection >= 50
        ? '#f59e0b'
        : '#ef4444';
  const globalProtectionLabel =
    avgProtection >= 80
      ? 'Excelente'
      : avgProtection >= 50
        ? 'Parcial'
        : 'Em Risco';
  const GlobalIcon =
    avgProtection >= 80
      ? ShieldCheck
      : avgProtection >= 50
        ? Shield
        : ShieldAlert;

  const allAlerts = sortProtectionAlerts(
    instances.flatMap((i) =>
      (i.alerts || []).map((a) => ({
        ...a,
        chipName: i.profileName || i.name,
        instanceName: i.name,
      }))
    )
  );

  return (
    <>
      {total > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '1rem',
            marginBottom: '1.25rem',
          }}
        >
          <div
            className="card-glass"
            style={{
              padding: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              border: `1px solid ${globalProtectionColor}25`,
            }}
          >
            <div
              style={{
                padding: '0.75rem',
                background: `${globalProtectionColor}15`,
                color: globalProtectionColor,
                borderRadius: '12px',
              }}
            >
              <GlobalIcon size={24} />
            </div>
            <div>
              <div
                style={{
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  color: globalProtectionColor,
                }}
              >
                {avgProtection}%
              </div>
              <div
                style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)' }}
              >
                Proteção {globalProtectionLabel}
              </div>
            </div>
          </div>

          <div
            className="card-glass"
            style={{
              padding: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
            }}
          >
            <div
              style={{
                padding: '0.75rem',
                background: 'rgba(59,130,246,0.1)',
                color: '#3b82f6',
                borderRadius: '12px',
              }}
            >
              <Smartphone size={24} />
            </div>
            <div>
              <div
                style={{ fontSize: '1.5rem', fontWeight: 800, color: 'white' }}
              >
                {total}
              </div>
              <div
                style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)' }}
              >
                Chips Cadastrados
              </div>
            </div>
          </div>

          <div
            className="card-glass"
            style={{
              padding: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
            }}
          >
            <div
              style={{
                padding: '0.75rem',
                background: 'rgba(16,185,129,0.1)',
                color: '#10b981',
                borderRadius: '12px',
              }}
            >
              <Wifi size={24} />
            </div>
            <div>
              <div
                style={{
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  color: '#10b981',
                }}
              >
                {connected}
              </div>
              <div
                style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)' }}
              >
                Conectados
              </div>
            </div>
          </div>

          <div
            className="card-glass"
            style={{
              padding: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              border:
                highAlerts > 0 ? '1px solid rgba(239,68,68,0.2)' : undefined,
            }}
          >
            <div
              style={{
                padding: '0.75rem',
                background:
                  highAlerts > 0
                    ? 'rgba(239,68,68,0.1)'
                    : 'rgba(245,158,11,0.1)',
                color: highAlerts > 0 ? '#ef4444' : '#f59e0b',
                borderRadius: '12px',
              }}
            >
              <AlertTriangle size={24} />
            </div>
            <div>
              <div
                style={{
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  color:
                    highAlerts > 0
                      ? '#ef4444'
                      : totalAlerts > 0
                        ? '#f59e0b'
                        : '#10b981',
                }}
              >
                {totalAlerts}
              </div>
              <div
                style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)' }}
              >
                {totalAlerts === 0
                  ? 'Sem Alertas'
                  : `Alertas Ativos (${highAlerts} críticos)`}
              </div>
            </div>
          </div>
        </div>
      )}

      <ProtectionAlertsList
        allAlerts={allAlerts}
        instances={instances}
        onRefreshInstances={onRefreshInstances}
      />
      <ProtectionGuidePanel />
    </>
  );
}
