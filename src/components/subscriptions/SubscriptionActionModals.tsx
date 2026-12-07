import React from 'react';
import { BadgeCheck, Check, X } from 'lucide-react';
import {
  PLAN_OPTIONS,
  Subscription,
} from '@/components/subscriptions/subscriptions-types';

interface SubscriptionActionModalsProps {
  confirmDelete: Subscription | null;
  onCloseDelete: () => void;
  onConfirmDelete: () => void;
  confirmPayment: Subscription | null;
  paymentMonths: number;
  onPaymentMonthsChange: (months: number) => void;
  paymentConnections: number;
  onPaymentConnectionsChange: (conns: number) => void;
  isConfirming: boolean;
  onClosePayment: () => void;
  onConfirmPayment: () => void;
}

const MODAL_FOOTER_STYLE = {
  borderTop: '1px solid rgba(255,255,255,0.08)',
  padding: '1rem 1.5rem',
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '0.75rem',
};

const LABEL_STYLE = {
  fontSize: '0.82rem',
  fontWeight: 600,
  color: '#cbd5e1',
  display: 'block',
  marginBottom: '0.35rem',
};

function ConfirmDeleteSubscriptionModal({
  sub,
  onClose,
  onConfirm,
}: {
  sub: Subscription;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="modal-overlay" style={{ zIndex: 1000 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '450px',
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
            style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc' }}
          >
            Excluir assinatura?
          </h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <div className="modal-body" style={{ padding: '1.5rem' }}>
          <p style={{ color: '#cbd5e1', fontSize: '0.9rem' }}>
            Excluir a assinatura de <strong>{sub.username}</strong> ({sub.phone}
            )? Ela não receberá mais avisos de vencimento.
          </p>
        </div>
        <div className="modal-footer" style={MODAL_FOOTER_STYLE}>
          <button onClick={onClose} className="btn btn-secondary">
            Cancelar
          </button>
          <button onClick={onConfirm} className="btn btn-danger">
            Excluir
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmPaymentModal({
  sub,
  paymentMonths,
  onMonthsChange,
  paymentConnections,
  onConnectionsChange,
  isConfirming,
  onClose,
  onConfirm,
}: {
  sub: Subscription;
  paymentMonths: number;
  onMonthsChange: (months: number) => void;
  paymentConnections: number;
  onConnectionsChange: (conns: number) => void;
  isConfirming: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="modal-overlay" style={{ zIndex: 1000 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '450px',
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
            <BadgeCheck size={18} /> Confirmar pagamento
          </h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <div
          className="modal-body"
          style={{
            padding: '1.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
          }}
        >
          <p style={{ color: '#cbd5e1', fontSize: '0.9rem' }}>
            Confirmar o pagamento de <strong>{sub.username}</strong> (
            {sub.phone}
            )? A assinatura é renovada e o cliente recebe a mensagem de
            confirmação no WhatsApp.
          </p>
          <div>
            <label style={LABEL_STYLE}>Duração do plano pago</label>
            <select
              value={paymentMonths}
              onChange={(e) => onMonthsChange(Number(e.target.value))}
              className="input-control"
            >
              {PLAN_OPTIONS.map((opt) => (
                <option key={opt.months} value={opt.months}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p
              style={{
                fontSize: '0.78rem',
                color: '#94a3b8',
                marginTop: '0.35rem',
              }}
            >
              O novo vencimento soma a duração ao vencimento atual (se ainda
              estiver no futuro) ou a partir de agora.
            </p>
          </div>
          <div>
            <label style={LABEL_STYLE}>Telas do plano pago</label>
            <select
              value={paymentConnections}
              onChange={(e) => onConnectionsChange(Number(e.target.value))}
              className="input-control"
            >
              <option value={1}>1 tela</option>
              <option value={2}>2 telas</option>
              <option value={3}>3 telas</option>
            </select>
          </div>
        </div>
        <div className="modal-footer" style={MODAL_FOOTER_STYLE}>
          <button onClick={onClose} className="btn btn-secondary">
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            className="btn btn-primary"
            disabled={isConfirming}
          >
            <Check size={16} /> {isConfirming ? 'Confirmando...' : 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SubscriptionActionModals({
  confirmDelete,
  onCloseDelete,
  onConfirmDelete,
  confirmPayment,
  paymentMonths,
  onPaymentMonthsChange,
  paymentConnections,
  onPaymentConnectionsChange,
  isConfirming,
  onClosePayment,
  onConfirmPayment,
}: SubscriptionActionModalsProps) {
  return (
    <>
      {confirmDelete && (
        <ConfirmDeleteSubscriptionModal
          sub={confirmDelete}
          onClose={onCloseDelete}
          onConfirm={onConfirmDelete}
        />
      )}
      {confirmPayment && (
        <ConfirmPaymentModal
          sub={confirmPayment}
          paymentMonths={paymentMonths}
          onMonthsChange={onPaymentMonthsChange}
          paymentConnections={paymentConnections}
          onConnectionsChange={onPaymentConnectionsChange}
          isConfirming={isConfirming}
          onClose={onClosePayment}
          onConfirm={onConfirmPayment}
        />
      )}
    </>
  );
}
