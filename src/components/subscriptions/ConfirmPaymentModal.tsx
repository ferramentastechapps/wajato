'use client';

import React from 'react';
import { BadgeCheck, Check, Megaphone, X } from 'lucide-react';
import {
  PLAN_OPTIONS,
  SCREEN_OPTIONS,
  Subscription,
  type SubscriptionInstanceOption,
  formatDateBR,
  formatPhoneDisplay,
} from '@/components/subscriptions/subscriptions-types';
import { addMonthsEndOfDayBRT } from '@/lib/subscriptions-expiry';

export interface PaymentConfirmationDraft {
  sub: Subscription;
  months: number;
  connections: number;
  name: string;
  username: string;
  panel: string;
  sendConfirmation: boolean;
  preferredInstanceName: string;
}

const LABEL_STYLE = {
  fontSize: '0.8rem',
  fontWeight: 600,
  color: '#cbd5e1',
  display: 'block',
  marginBottom: '0.35rem',
};

function pillStyle(active: boolean) {
  return {
    padding: '0.42rem 0.8rem',
    borderRadius: '8px',
    fontSize: '0.82rem',
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
    border: active
      ? '1px solid rgba(16, 185, 129, 0.75)'
      : '1px solid rgba(255, 255, 255, 0.12)',
    background: active
      ? 'rgba(16, 185, 129, 0.2)'
      : 'rgba(255, 255, 255, 0.04)',
    color: active ? '#6ee7b7' : '#cbd5e1',
  };
}

function PaymentPlanOptionsFields({
  draft,
  instances,
  onPatch,
}: {
  draft: PaymentConfirmationDraft;
  instances: SubscriptionInstanceOption[];
  onPatch: (patch: Partial<PaymentConfirmationDraft>) => void;
}) {
  const { sub } = draft;
  const now = new Date();
  const base =
    sub.status !== 'trial' && new Date(sub.expiresAt).getTime() > now.getTime()
      ? new Date(sub.expiresAt)
      : now;
  const previewExpiry = formatDateBR(
    addMonthsEndOfDayBRT(base, draft.months).toISOString()
  );

  return (
    <>
      <div>
        <label style={LABEL_STYLE}>Tempo (duração do plano pago)</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {PLAN_OPTIONS.map((opt) => (
            <button
              key={opt.months}
              type="button"
              onClick={() => onPatch({ months: opt.months })}
              style={pillStyle(draft.months === opt.months)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p
          style={{
            fontSize: '0.78rem',
            color: '#94a3b8',
            marginTop: '0.35rem',
          }}
        >
          Novo vencimento previsto:{' '}
          <strong style={{ color: '#6ee7b7' }}>{previewExpiry}</strong>
        </p>
      </div>

      <div>
        <label style={LABEL_STYLE}>Quantas telas</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {SCREEN_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => onPatch({ connections: count })}
              style={pillStyle(draft.connections === count)}
            >
              {count} {count === 1 ? 'tela' : 'telas'}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label style={LABEL_STYLE}>Chip para notificações e confirmação</label>
        <select
          value={draft.preferredInstanceName}
          onChange={(e) => onPatch({ preferredInstanceName: e.target.value })}
          className="input-control"
        >
          <option value="">Automático (última conversa / oficial)</option>
          {instances.map((inst) => (
            <option key={inst.name} value={inst.name}>
              {inst.name}
              {inst.isOfficial ? ' (Oficial)' : ''}
              {inst.status !== 'CONNECTED' ? ' (Desconectado)' : ''}
            </option>
          ))}
          {draft.preferredInstanceName &&
            !instances.some((i) => i.name === draft.preferredInstanceName) && (
              <option value={draft.preferredInstanceName}>
                {draft.preferredInstanceName} (não encontrado)
              </option>
            )}
        </select>
      </div>

      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.55rem',
          fontSize: '0.84rem',
          color: '#cbd5e1',
          cursor: 'pointer',
        }}
      >
        <input
          type="checkbox"
          checked={draft.sendConfirmation}
          onChange={(e) => onPatch({ sendConfirmation: e.target.checked })}
        />
        Enviar mensagem de confirmação automática no WhatsApp
      </label>
    </>
  );
}

export function ConfirmPaymentModal({
  draft,
  instances,
  onPatch,
  isConfirming,
  onClose,
  onConfirm,
}: {
  draft: PaymentConfirmationDraft;
  instances: SubscriptionInstanceOption[];
  onPatch: (patch: Partial<PaymentConfirmationDraft>) => void;
  isConfirming: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { sub } = draft;
  const isTrial = sub.status === 'trial';

  return (
    <div className="modal-overlay" style={{ zIndex: 1000 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '520px',
          width: '100%',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div
          className="modal-header"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
        >
          <h3
            className="modal-title"
            style={{
              fontSize: '1.1rem',
              fontWeight: 700,
              color: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <BadgeCheck size={18} style={{ color: '#10b981' }} />{' '}
            {isTrial ? 'Marcar que Assinou' : 'Confirmar Pagamento / Renovar'}
          </h3>
          <X className="modal-close" onClick={onClose} />
        </div>

        <div
          className="modal-body"
          style={{
            padding: '1.35rem 1.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
          }}
        >
          {sub.campaignOrigin && (
            <div
              style={{
                padding: '0.55rem 0.8rem',
                borderRadius: '8px',
                background: 'rgba(168, 85, 247, 0.14)',
                border: '1px solid rgba(168, 85, 247, 0.3)',
                color: '#e9d5ff',
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
              }}
            >
              <Megaphone size={14} />
              <span>
                Veio do disparo:{' '}
                <strong>{sub.campaignOrigin.campaignName}</strong>
              </span>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.85rem',
            }}
          >
            <div>
              <label style={LABEL_STYLE}>Nome do cliente</label>
              <input
                value={draft.name}
                onChange={(e) => onPatch({ name: e.target.value })}
                placeholder="Opcional"
                className="input-control"
              />
            </div>
            <div>
              <label style={LABEL_STYLE}>Telefone</label>
              <input
                value={formatPhoneDisplay(sub.phone)}
                disabled
                className="input-control"
                style={{ opacity: 0.7 }}
              />
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.85rem',
            }}
          >
            <div>
              <label style={LABEL_STYLE}>Painel</label>
              <select
                value={draft.panel}
                onChange={(e) => onPatch({ panel: e.target.value })}
                className="input-control"
              >
                <option value="painel_plus">Painel Plus</option>
                <option value="smartplay">SmartPlay</option>
              </select>
            </div>
            <div>
              <label style={LABEL_STYLE}>Usuário (login)</label>
              <input
                value={draft.username}
                onChange={(e) => onPatch({ username: e.target.value })}
                className="input-control"
              />
            </div>
          </div>

          <PaymentPlanOptionsFields
            draft={draft}
            instances={instances}
            onPatch={onPatch}
          />
        </div>

        <div
          className="modal-footer"
          style={{
            borderTop: '1px solid rgba(255,255,255,0.08)',
            padding: '1rem 1.5rem',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
          }}
        >
          <button onClick={onClose} className="btn btn-secondary">
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            className="btn btn-primary"
            style={{ background: '#10b981' }}
            disabled={isConfirming || !draft.username.trim()}
          >
            <Check size={16} />{' '}
            {isConfirming
              ? 'Salvando...'
              : isTrial
                ? 'Confirmar que Assinou'
                : 'Confirmar Pagamento'}
          </button>
        </div>
      </div>
    </div>
  );
}
