'use client';

import React from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  Check,
  Copy,
  Edit,
  Link2,
  MessageCircle,
  Send,
  Trash2,
} from 'lucide-react';
import {
  STATUS_BADGE,
  STATUS_LABELS,
  Subscription,
  type SubscriptionInstanceOption,
  formatDateBR,
  formatDateTimeBR,
  formatPhoneDisplay,
  formatPlanParts,
  getExpiryBadge,
  isPhoneLikeName,
} from '@/components/subscriptions/subscriptions-types';
import { getEffectiveSubscriptionStatus } from '@/lib/subscriptions-expiry';

interface SubscriptionRowProps {
  sub: Subscription;
  instances: SubscriptionInstanceOption[];
  copiedKey: string | null;
  onCopy: (key: string, text: string) => void;
  onConfirmPayment: (sub: Subscription) => void;
  onSendNotice: (sub: Subscription) => void;
  isSendingNotice: boolean;
  onChangeInstance: (sub: Subscription, instanceName: string) => void;
  isUpdatingInstance: boolean;
  onEdit: (sub: Subscription) => void;
  onRequestDelete: (sub: Subscription) => void;
}

function SubscriptionRowActions({
  sub,
  copiedKey,
  onCopy,
  onConfirmPayment,
  onSendNotice,
  isSendingNotice,
  onEdit,
  onRequestDelete,
}: SubscriptionRowProps) {
  const isTrial = sub.status === 'trial';
  const payCopied = copiedKey === `pay-${sub.id}`;

  return (
    <div
      style={{
        display: 'flex',
        gap: '0.35rem',
        flexWrap: 'nowrap',
        alignItems: 'center',
      }}
    >
      <button
        type="button"
        onClick={() => onConfirmPayment(sub)}
        className="btn btn-primary"
        style={{
          padding: '0.4rem 0.6rem',
          background: isTrial ? '#10b981' : undefined,
          fontSize: '0.76rem',
        }}
        title={
          isTrial
            ? 'Marcar que assinou (converter teste em plano pago)'
            : 'Confirmar pagamento / Renovar'
        }
      >
        <BadgeCheck size={14} />
        {isTrial && <span>Assinou</span>}
      </button>

      <button
        type="button"
        onClick={() => onSendNotice(sub)}
        className="btn btn-secondary"
        style={{ padding: '0.4rem 0.55rem' }}
        disabled={isSendingNotice}
        title="Enviar aviso / link de renovação no WhatsApp agora"
      >
        <Send size={14} />
      </button>

      <Link
        href={`/chat?phone=${encodeURIComponent(sub.phone)}`}
        className="btn btn-secondary"
        style={{ padding: '0.4rem 0.55rem' }}
        title="Abrir conversa no Chat"
      >
        <MessageCircle size={14} />
      </Link>

      {sub.payUrl && (
        <button
          type="button"
          onClick={() => onCopy(`pay-${sub.id}`, sub.payUrl || '')}
          className="btn btn-secondary"
          style={{
            padding: '0.4rem 0.55rem',
            color: payCopied ? '#10b981' : undefined,
          }}
          title="Copiar link de pagamento"
        >
          {payCopied ? <Check size={14} /> : <Link2 size={14} />}
        </button>
      )}

      <button
        type="button"
        onClick={() => onEdit(sub)}
        className="btn btn-secondary"
        style={{ padding: '0.4rem 0.55rem' }}
        title="Editar assinatura"
      >
        <Edit size={14} />
      </button>

      <button
        type="button"
        onClick={() => onRequestDelete(sub)}
        className="btn btn-danger"
        style={{ padding: '0.4rem 0.55rem' }}
        title="Excluir"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

function ClientCell({
  sub,
  onEdit,
}: {
  sub: Subscription;
  onEdit: (sub: Subscription) => void;
}) {
  const hasRealName = !isPhoneLikeName(sub.contact?.name);
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.2rem',
        minWidth: 165,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <span
          style={{
            fontWeight: 600,
            color: hasRealName ? 'var(--text-primary)' : 'var(--text-muted)',
            fontStyle: hasRealName ? 'normal' : 'italic',
          }}
        >
          {hasRealName ? sub.contact?.name : 'Sem nome'}
        </span>
        {!hasRealName && (
          <button
            type="button"
            onClick={() => onEdit(sub)}
            style={{
              fontSize: '0.7rem',
              color: '#60a5fa',
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            + nome
          </button>
        )}
      </div>
      <div
        style={{
          fontSize: '0.78rem',
          color: 'var(--text-muted)',
          fontFamily: 'monospace',
        }}
      >
        {formatPhoneDisplay(sub.phone)}
      </div>
      {sub.campaignOrigin && (
        <span
          style={{
            display: 'inline-block',
            alignSelf: 'flex-start',
            fontSize: '0.68rem',
            fontWeight: 600,
            padding: '0.1rem 0.45rem',
            borderRadius: '999px',
            background: 'rgba(168, 85, 247, 0.16)',
            color: '#d8b4fe',
            border: '1px solid rgba(168, 85, 247, 0.28)',
          }}
        >
          📣 {sub.campaignOrigin.campaignName}
        </span>
      )}
    </div>
  );
}

function PanelUserCell({
  sub,
  copied,
  onCopy,
}: {
  sub: Subscription;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.25rem',
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          fontSize: '0.74rem',
          fontWeight: 600,
          color: sub.panel === 'painel_plus' ? '#93c5fd' : '#6ee7b7',
        }}
      >
        {sub.panel === 'painel_plus' ? 'Painel Plus' : 'SmartPlay'}
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        <span style={{ fontFamily: 'monospace', fontSize: '0.84rem' }}>
          {sub.username}
        </span>
        <button
          type="button"
          onClick={onCopy}
          title="Copiar usuário"
          style={{
            color: copied ? '#10b981' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </button>
      </div>
    </div>
  );
}

function PlanCell({ sub }: { sub: Subscription }) {
  const plan = formatPlanParts(sub.planName, sub.connections);
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.25rem',
        maxWidth: 210,
      }}
    >
      <span
        style={{
          fontSize: '0.86rem',
          color: 'var(--text-primary)',
          fontWeight: 500,
        }}
      >
        {plan.title}
      </span>
      {plan.screens && (
        <span
          style={{
            alignSelf: 'flex-start',
            fontSize: '0.72rem',
            fontWeight: 600,
            padding: '0.1rem 0.5rem',
            borderRadius: '999px',
            background: 'rgba(59, 130, 246, 0.14)',
            color: '#93c5fd',
          }}
        >
          {plan.screens}
        </span>
      )}
    </div>
  );
}

export function SubscriptionRow(props: SubscriptionRowProps) {
  const {
    sub,
    instances,
    copiedKey,
    onCopy,
    onEdit,
    onChangeInstance,
    isUpdatingInstance,
  } = props;
  const effectiveStatus = getEffectiveSubscriptionStatus(
    sub.status,
    sub.expiresAt
  );
  const expiryBadge = getExpiryBadge(sub.expiresAt, effectiveStatus);
  const selectedChip = sub.contact?.preferredInstanceName || '';
  const selectedChipObj = selectedChip
    ? instances.find((i) => i.name === selectedChip)
    : undefined;
  const isChipDisconnected = Boolean(
    selectedChip && (!selectedChipObj || selectedChipObj.status !== 'CONNECTED')
  );

  return (
    <tr>
      <td>
        <ClientCell sub={sub} onEdit={onEdit} />
      </td>
      <td>
        <PanelUserCell
          sub={sub}
          copied={copiedKey === `user-${sub.id}`}
          onCopy={() => onCopy(`user-${sub.id}`, sub.username)}
        />
      </td>
      <td>
        <PlanCell sub={sub} />
      </td>
      <td>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.2rem',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ fontSize: '0.86rem', fontWeight: 500 }}>
            {sub.status === 'trial'
              ? formatDateTimeBR(sub.expiresAt)
              : formatDateBR(sub.expiresAt)}
          </span>
          {expiryBadge && (
            <span
              style={{
                fontSize: '0.73rem',
                fontWeight: 600,
                color: expiryBadge.color,
              }}
            >
              {expiryBadge.text}
            </span>
          )}
        </div>
      </td>
      <td>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.25rem',
            alignItems: 'flex-start',
          }}
        >
          <span className={STATUS_BADGE[effectiveStatus] || 'badge'}>
            {STATUS_LABELS[effectiveStatus] || effectiveStatus}
          </span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {sub.warnedAt
              ? `Aviso: ${formatDateBR(sub.warnedAt)}`
              : 'Sem aviso'}
          </span>
          <select
            value={selectedChip}
            disabled={isUpdatingInstance}
            onChange={(e) => onChangeInstance(sub, e.target.value)}
            title={
              isChipDisconnected
                ? `Chip "${selectedChip}" está desconectado (o sistema usará outro chip conectado como fallback até você trocar ou reconectar)`
                : 'Chip usado para enviar notificações para este lead'
            }
            style={{
              maxWidth: 165,
              padding: '0.2rem 0.4rem',
              borderRadius: 6,
              fontSize: '0.72rem',
              background: isChipDisconnected
                ? 'rgba(245, 158, 11, 0.14)'
                : 'rgba(255, 255, 255, 0.05)',
              border: isChipDisconnected
                ? '1px solid rgba(245, 158, 11, 0.45)'
                : '1px solid rgba(255, 255, 255, 0.12)',
              color: isChipDisconnected ? '#fcd34d' : '#cbd5e1',
              cursor: isUpdatingInstance ? 'wait' : 'pointer',
              outline: 'none',
            }}
          >
            <option value="">Chip: Automático</option>
            {instances.map((inst) => (
              <option key={inst.name} value={inst.name}>
                📱 {inst.name}
                {inst.isOfficial ? ' ★' : ''}
                {inst.status !== 'CONNECTED' ? ' (off)' : ''}
              </option>
            ))}
            {selectedChip && !selectedChipObj && (
              <option value={selectedChip}>📱 {selectedChip} (off)</option>
            )}
          </select>
        </div>
      </td>
      <td>
        <SubscriptionRowActions {...props} />
      </td>
    </tr>
  );
}
