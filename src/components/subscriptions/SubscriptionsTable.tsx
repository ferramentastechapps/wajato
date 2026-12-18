'use client';

import React, { useState } from 'react';
import { CalendarClock, Plus } from 'lucide-react';
import type {
  Subscription,
  SubscriptionInstanceOption,
} from '@/components/subscriptions/subscriptions-types';
import { SubscriptionRow } from '@/components/subscriptions/SubscriptionRow';

interface SubscriptionsTableProps {
  loading: boolean;
  subscriptions: Subscription[];
  instances: SubscriptionInstanceOption[];
  onCreate: () => void;
  onConfirmPayment: (sub: Subscription) => void;
  onSendNotice: (sub: Subscription) => void;
  sendingNoticeId: string | null;
  onChangeInstance: (sub: Subscription, instanceName: string) => void;
  updatingInstanceId: string | null;
  onEdit: (sub: Subscription) => void;
  onRequestDelete: (sub: Subscription) => void;
}

export function SubscriptionsTable({
  loading,
  subscriptions,
  instances,
  onCreate,
  onConfirmPayment,
  onSendNotice,
  sendingNoticeId,
  onChangeInstance,
  updatingInstanceId,
  onEdit,
  onRequestDelete,
}: SubscriptionsTableProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(
      () => setCopiedKey((prev) => (prev === key ? null : prev)),
      1800
    );
  };

  if (loading) {
    return (
      <div
        className="card-glass"
        style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af' }}
      >
        Carregando assinaturas...
      </div>
    );
  }

  if (subscriptions.length === 0) {
    return (
      <div
        className="card-glass"
        style={{ padding: '3.5rem', textAlign: 'center', color: '#6b7280' }}
      >
        <CalendarClock
          size={40}
          style={{ margin: '0 auto 1rem', opacity: 0.5 }}
        />
        <p>Nenhuma assinatura encontrada neste filtro.</p>
        <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
          Os testes gerados pelo agente aparecem aqui sozinhos. Cadastre os
          clientes manuais clicando abaixo.
        </p>
        <button
          type="button"
          onClick={onCreate}
          className="btn btn-primary"
          style={{ marginTop: '1rem' }}
        >
          <Plus size={16} /> Nova Assinatura
        </button>
      </div>
    );
  }

  return (
    <div className="card-glass">
      <div
        className="table-container"
        style={{ border: 'none', borderRadius: 0 }}
      >
        <table className="custom-table">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Painel / Usuário</th>
              <th>Plano &amp; Telas</th>
              <th>Vencimento</th>
              <th>Status &amp; Aviso</th>
              <th style={{ width: 230 }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {subscriptions.map((sub) => (
              <SubscriptionRow
                key={sub.id}
                sub={sub}
                instances={instances}
                copiedKey={copiedKey}
                onCopy={handleCopy}
                onConfirmPayment={onConfirmPayment}
                onSendNotice={onSendNotice}
                isSendingNotice={sendingNoticeId === sub.id}
                onChangeInstance={onChangeInstance}
                isUpdatingInstance={updatingInstanceId === sub.id}
                onEdit={onEdit}
                onRequestDelete={onRequestDelete}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
