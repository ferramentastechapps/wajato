'use client';

import React, { useState } from 'react';
import { AlertTriangle, ChevronRight, Clock } from 'lucide-react';
import type { Instance } from './connections-types';
import {
  formatAlertTimeBadge,
  formatDateTimeBRT,
  formatRelativeTime,
  sortProtectionAlerts,
  type NamedAlert,
} from './alert-modal-helpers';
import { ProtectionAlertModal } from './ProtectionAlertModal';

function getSeverityVisuals(severity: NamedAlert['severity']) {
  if (severity === 'HIGH') return { color: '#ef4444', icon: '🔴' };
  if (severity === 'MEDIUM') return { color: '#f59e0b', icon: '⚠️' };
  return { color: '#3b82f6', icon: '💡' };
}

function AlertTimestampBadge({
  alert,
  color,
}: {
  alert: NamedAlert;
  color: string;
}) {
  const iso = alert.pausedAt ?? alert.triggeredAt;
  const formatted = formatAlertTimeBadge(iso);
  if (!formatted) return null;

  const isPaused = Boolean(alert.pausedAt);
  const rel = formatRelativeTime(iso);
  const title = `${isPaused ? 'Pausado em ' : ''}${formatDateTimeBRT(iso)}${rel ? ` (${rel})` : ''}`;

  return (
    <span
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '0.67rem',
        fontWeight: isPaused ? 600 : 500,
        color: isPaused ? color : 'rgba(255,255,255,0.55)',
        background: isPaused ? `${color}18` : 'rgba(255,255,255,0.05)',
        border: isPaused ? `1px solid ${color}33` : 'none',
        borderRadius: '999px',
        padding: '0.12rem 0.5rem',
        flexShrink: 0,
        whiteSpace: 'nowrap',
      }}
    >
      <Clock size={11} />
      {isPaused ? `Pausado às ${formatted}` : formatted}
    </span>
  );
}

function ProtectionAlertRow({
  alert,
  onSelect,
}: {
  alert: NamedAlert;
  onSelect: (alert: NamedAlert) => void;
}) {
  const { color, icon } = getSeverityVisuals(alert.severity);
  return (
    <button
      type="button"
      onClick={() => onSelect(alert)}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.5rem',
        padding: '0.45rem 0.65rem',
        background: `${color}08`,
        border: 'none',
        borderRadius: '6px',
        borderLeft: `3px solid ${color}`,
        fontSize: '0.75rem',
        cursor: 'pointer',
        textAlign: 'left',
        width: '100%',
        transition: 'background 0.15s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = `${color}18`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = `${color}08`;
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          minWidth: 0,
        }}
      >
        <span>{icon}</span>
        <span
          style={{
            fontWeight: 700,
            color,
            minWidth: '80px',
            flexShrink: 0,
          }}
        >
          {alert.chipName}
        </span>
        <span style={{ color: 'rgba(255,255,255,0.68)' }}>{alert.message}</span>
      </div>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          flexShrink: 0,
        }}
      >
        <AlertTimestampBadge alert={alert} color={color} />
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '2px',
            fontSize: '0.68rem',
            color: 'rgba(255,255,255,0.4)',
            flexShrink: 0,
          }}
        >
          Detalhes
          <ChevronRight size={13} />
        </span>
      </div>
    </button>
  );
}

export function ProtectionAlertsList({
  allAlerts,
  instances = [],
  onRefreshInstances,
}: {
  allAlerts: NamedAlert[];
  instances?: Instance[];
  onRefreshInstances?: () => Promise<void>;
}) {
  const [selectedAlert, setSelectedAlert] = useState<NamedAlert | null>(null);
  const [showAll, setShowAll] = useState(false);

  if (allAlerts.length === 0) return null;

  const sortedAlerts = sortProtectionAlerts(allAlerts);
  const visibleAlerts = showAll ? sortedAlerts : sortedAlerts.slice(0, 8);
  const selectedInstance = selectedAlert
    ? instances.find((i) => i.name === selectedAlert.instanceName)
    : undefined;

  return (
    <>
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
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginBottom: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={16} color="#f59e0b" />
            <span
              style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f59e0b' }}
            >
              Ações Recomendadas para Proteger Seus Números
            </span>
          </div>
          <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.45)' }}>
            Clique em um alerta para ver detalhes e horários
          </span>
        </div>

        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}
        >
          {visibleAlerts.map((alert, i) => (
            <ProtectionAlertRow
              key={`${alert.instanceName}-${alert.type || i}`}
              alert={alert}
              onSelect={setSelectedAlert}
            />
          ))}

          {allAlerts.length > 8 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              style={{
                fontSize: '0.72rem',
                color: '#f59e0b',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                textAlign: 'center',
                padding: '0.3rem',
                fontWeight: 600,
              }}
            >
              {showAll
                ? 'Mostrar menos alertas'
                : `+${allAlerts.length - 8} alertas adicionais (ver todos)`}
            </button>
          )}
        </div>
      </div>

      {selectedAlert && (
        <ProtectionAlertModal
          alert={selectedAlert}
          instance={selectedInstance}
          onClose={() => setSelectedAlert(null)}
          onRefreshInstances={onRefreshInstances}
        />
      )}
    </>
  );
}
