'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { Alert } from './connections-types';

type NamedAlert = Alert & { chipName: string };

export function ProtectionAlertsList({
  allAlerts,
}: {
  allAlerts: NamedAlert[];
}) {
  if (allAlerts.length === 0) return null;
  return (
    <div
      className="card-glass"
      style={{
        padding: '1rem 1.25rem',
        marginBottom: '1.25rem',
        border: '1px solid rgba(245,158,11,0.15)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          marginBottom: '0.75rem',
        }}
      >
        <AlertTriangle size={16} color="#f59e0b" />
        <span
          style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f59e0b' }}
        >
          Ações Recomendadas para Proteger Seus Números
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        {allAlerts.slice(0, 8).map((alert, i) => {
          const sevColor =
            alert.severity === 'HIGH'
              ? '#ef4444'
              : alert.severity === 'MEDIUM'
                ? '#f59e0b'
                : '#3b82f6';
          const sevIcon =
            alert.severity === 'HIGH'
              ? '🔴'
              : alert.severity === 'MEDIUM'
                ? '⚠️'
                : '💡';
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.4rem 0.65rem',
                background: `${sevColor}08`,
                borderRadius: '6px',
                borderLeft: `3px solid ${sevColor}`,
                fontSize: '0.75rem',
              }}
            >
              <span>{sevIcon}</span>
              <span
                style={{ fontWeight: 700, color: sevColor, minWidth: '80px' }}
              >
                {alert.chipName}
              </span>
              <span style={{ color: 'rgba(255,255,255,0.6)' }}>
                {alert.message}
              </span>
            </div>
          );
        })}
        {allAlerts.length > 8 && (
          <div
            style={{
              fontSize: '0.7rem',
              color: 'rgba(255,255,255,0.4)',
              textAlign: 'center',
              padding: '0.25rem',
            }}
          >
            +{allAlerts.length - 8} alertas adicionais
          </div>
        )}
      </div>
    </div>
  );
}
