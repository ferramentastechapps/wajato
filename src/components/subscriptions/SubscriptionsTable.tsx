import React from 'react';
import { CalendarClock, Plus, Trash2, Edit, BadgeCheck } from 'lucide-react';
import {
  STATUS_BADGE,
  STATUS_LABELS,
  Subscription,
  formatDateBR,
} from '@/components/subscriptions/subscriptions-types';

interface SubscriptionsTableProps {
  loading: boolean;
  subscriptions: Subscription[];
  onCreate: () => void;
  onConfirmPayment: (sub: Subscription) => void;
  onEdit: (sub: Subscription) => void;
  onRequestDelete: (sub: Subscription) => void;
}

export function SubscriptionsTable({
  loading,
  subscriptions,
  onCreate,
  onConfirmPayment,
  onEdit,
  onRequestDelete,
}: SubscriptionsTableProps) {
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
        style={{ padding: '4rem', textAlign: 'center', color: '#6b7280' }}
      >
        <CalendarClock
          size={40}
          style={{ margin: '0 auto 1rem', opacity: 0.5 }}
        />
        <p>Nenhuma assinatura encontrada.</p>
        <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
          Os testes gerados pelo agente aparecem aqui sozinhos. Cadastre os
          clientes que você criou na mão no painel.
        </p>
        <button
          onClick={onCreate}
          className="btn btn-primary"
          style={{ marginTop: '1rem' }}
        >
          <Plus size={16} /> Cadastrar a primeira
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
              <th>Cliente / Telefone</th>
              <th>Painel</th>
              <th>Usuário</th>
              <th>Plano</th>
              <th>Vencimento</th>
              <th>Status</th>
              <th>Aviso enviado</th>
              <th style={{ width: 140 }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {subscriptions.map((sub) => (
              <tr key={sub.id}>
                <td>
                  <div style={{ fontWeight: 600, color: '#f8fafc' }}>
                    {sub.contact?.name || '—'}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                    {sub.phone}
                  </div>
                </td>
                <td>
                  {sub.panel === 'painel_plus' ? 'Painel Plus' : 'SmartPlay'}
                </td>
                <td style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                  {sub.username}
                </td>
                <td>
                  {sub.planName || '—'}
                  {sub.connections
                    ? ` (${sub.connections} ${sub.connections === 1 ? 'conexão' : 'conexões'})`
                    : ''}
                </td>
                <td>{formatDateBR(sub.expiresAt)}</td>
                <td>
                  <span className={STATUS_BADGE[sub.status] || 'badge'}>
                    {STATUS_LABELS[sub.status] || sub.status}
                  </span>
                </td>
                <td style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                  {sub.warnedAt ? formatDateBR(sub.warnedAt) : '—'}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button
                      onClick={() => onConfirmPayment(sub)}
                      className="btn btn-primary"
                      style={{ padding: '0.4rem 0.6rem' }}
                      title="Confirmar pagamento"
                    >
                      <BadgeCheck size={14} />
                    </button>
                    <button
                      onClick={() => onEdit(sub)}
                      className="btn btn-secondary"
                      style={{ padding: '0.4rem 0.6rem' }}
                      title="Editar"
                    >
                      <Edit size={14} />
                    </button>
                    <button
                      onClick={() => onRequestDelete(sub)}
                      className="btn btn-danger"
                      style={{ padding: '0.4rem 0.6rem' }}
                      title="Excluir"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
