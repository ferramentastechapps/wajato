'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import type { InstanceAlertDiagnostics } from '@/lib/whatsapp/alert-diagnostics-types';
import type { ProtectionAlertType } from '@/lib/whatsapp/instances-protection';
import type { Instance } from './connections-types';
import {
  getAlertMeta,
  inferAlertType,
  type NamedAlert,
} from './alert-modal-helpers';
import { HealthDiagnosticsSection } from './HealthAlertDiagnostics';
import { OtherAlertDiagnosticsSection } from './OtherAlertDiagnostics';
import { PauseDiagnosticsSection } from './PauseAlertDiagnostics';

function ModalHeader({
  alert,
  title,
  sevColor,
  phoneDisplay,
  onClose,
}: {
  alert: NamedAlert;
  title: string;
  sevColor: string;
  phoneDisplay?: string | null;
  onClose: () => void;
}) {
  return (
    <div className="modal-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        {alert.severity === 'HIGH' ? (
          <ShieldAlert size={19} color={sevColor} />
        ) : (
          <AlertTriangle size={19} color={sevColor} />
        )}
        <div>
          <h3 style={{ margin: 0, fontSize: '0.98rem', color: 'white' }}>
            {title}
          </h3>
          <div
            style={{
              fontSize: '0.72rem',
              color: 'rgba(255,255,255,0.55)',
              marginTop: '2px',
            }}
          >
            Chip: <strong style={{ color: sevColor }}>{alert.chipName}</strong>
            {phoneDisplay ? ` • ${phoneDisplay}` : ''}
          </div>
        </div>
      </div>
      <button
        type="button"
        className="btn-close"
        onClick={onClose}
        aria-label="Fechar detalhes"
      >
        <X size={18} />
      </button>
    </div>
  );
}

function ModalActionsBox({ actions }: { actions: string[] }) {
  return (
    <div
      style={{
        padding: '0.75rem 0.9rem',
        borderRadius: '8px',
        background: 'rgba(16, 185, 129, 0.06)',
        border: '1px solid rgba(16, 185, 129, 0.16)',
      }}
    >
      <div
        style={{
          fontSize: '0.74rem',
          fontWeight: 700,
          color: '#6ee7b7',
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          marginBottom: '0.4rem',
        }}
      >
        <CheckCircle2 size={14} />O que fazer agora
      </div>
      <ul
        style={{
          margin: 0,
          paddingLeft: '1.15rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.25rem',
          fontSize: '0.72rem',
          color: 'rgba(255,255,255,0.72)',
          lineHeight: 1.4,
        }}
      >
        {actions.map((act, idx) => (
          <li key={idx}>{act}</li>
        ))}
      </ul>
    </div>
  );
}

function DiagnosticsBody(params: {
  loading: boolean;
  fetchError: string | null;
  alertType: ProtectionAlertType;
  diagnostics: InstanceAlertDiagnostics | null;
  instance?: Instance;
  fallbackPausedAt?: string | null;
  resetting: boolean;
  resetMessage: string | null;
  onResetCounter: () => Promise<void>;
}) {
  const { loading, fetchError, alertType, diagnostics, instance } = params;
  if (loading && !diagnostics) {
    return (
      <div
        style={{
          padding: '1.25rem',
          textAlign: 'center',
          fontSize: '0.78rem',
          color: 'rgba(255,255,255,0.5)',
        }}
      >
        Buscando histórico e horários detalhados do chip...
      </div>
    );
  }
  if (fetchError) {
    return (
      <div
        style={{
          padding: '0.75rem',
          borderRadius: '8px',
          background: 'rgba(239,68,68,0.1)',
          color: '#fca5a5',
          fontSize: '0.76rem',
        }}
      >
        {fetchError}
      </div>
    );
  }
  if (alertType === 'UNREPLIED_BLOCK') {
    return (
      <PauseDiagnosticsSection
        diagnostics={diagnostics}
        instance={instance}
        resetting={params.resetting}
        resetMessage={params.resetMessage}
        onResetCounter={params.onResetCounter}
      />
    );
  }
  if (alertType === 'HEALTH_DEGRADED' || alertType === 'HEALTH_CRITICAL') {
    return (
      <HealthDiagnosticsSection diagnostics={diagnostics} instance={instance} />
    );
  }
  return (
    <OtherAlertDiagnosticsSection
      type={alertType}
      diagnostics={diagnostics}
      instance={instance}
      fallbackPausedAt={params.fallbackPausedAt}
    />
  );
}

export function ProtectionAlertModal({
  alert,
  instance,
  onClose,
  onRefreshInstances,
}: {
  alert: NamedAlert;
  instance?: Instance;
  onClose: () => void;
  onRefreshInstances?: () => Promise<void>;
}) {
  const [diagnostics, setDiagnostics] =
    useState<InstanceAlertDiagnostics | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const alertType = inferAlertType(alert);
  const meta = getAlertMeta(alertType);
  const sevColor =
    alert.severity === 'HIGH'
      ? '#ef4444'
      : alert.severity === 'MEDIUM'
        ? '#f59e0b'
        : '#3b82f6';

  const loadDiagnostics = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(
        `/api/whatsapp/instances/${encodeURIComponent(alert.instanceName)}/alert-details`
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setFetchError(body.error || 'Não foi possível carregar os detalhes.');
        return;
      }
      const data: InstanceAlertDiagnostics = await res.json();
      setDiagnostics(data);
    } catch {
      setFetchError('Erro de conexão ao buscar detalhes do chip.');
    } finally {
      setLoading(false);
    }
  }, [alert.instanceName]);

  useEffect(() => {
    loadDiagnostics();
  }, [loadDiagnostics]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleResetUnreplied = async () => {
    setResetting(true);
    setResetMessage(null);
    try {
      const res = await fetch(
        `/api/whatsapp/instances/${encodeURIComponent(alert.instanceName)}/protection`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resetUnrepliedCount: true }),
        }
      );
      if (res.ok) {
        setResetMessage('Contador zerado! Chip liberado para novos envios.');
        if (onRefreshInstances) await onRefreshInstances();
        await loadDiagnostics();
      } else {
        const data = await res.json().catch(() => ({}));
        setFetchError(data.error || 'Erro ao reativar chip.');
      }
    } catch {
      setFetchError('Erro de conexão ao reativar chip.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-content"
        style={{
          maxWidth: '580px',
          width: '94vw',
          maxHeight: '88vh',
          overflowY: 'auto',
          border: `1px solid ${sevColor}35`,
        }}
      >
        <ModalHeader
          alert={alert}
          title={meta.title}
          sevColor={sevColor}
          phoneDisplay={diagnostics?.instance.phone || instance?.phone}
          onClose={onClose}
        />

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.95rem',
            marginTop: '1rem',
          }}
        >
          <div
            style={{
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              background: `${sevColor}10`,
              borderLeft: `3px solid ${sevColor}`,
              fontSize: '0.78rem',
              color: 'rgba(255,255,255,0.88)',
              lineHeight: 1.45,
            }}
          >
            <div
              style={{ fontWeight: 700, marginBottom: '4px', color: 'white' }}
            >
              {alert.message}
            </div>
            <div
              style={{ color: 'rgba(255,255,255,0.68)', fontSize: '0.74rem' }}
            >
              {meta.whatItMeans}
            </div>
          </div>

          <DiagnosticsBody
            loading={loading}
            fetchError={fetchError}
            alertType={alertType}
            diagnostics={diagnostics}
            instance={instance}
            fallbackPausedAt={alert.pausedAt}
            resetting={resetting}
            resetMessage={resetMessage}
            onResetCounter={handleResetUnreplied}
          />

          <ModalActionsBox actions={meta.actions} />
        </div>
      </div>
    </div>
  );
}
