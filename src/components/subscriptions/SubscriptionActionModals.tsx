'use client';

import React from 'react';
import { X } from 'lucide-react';
import {
  ConfirmPaymentModal,
  type PaymentConfirmationDraft,
} from '@/components/subscriptions/ConfirmPaymentModal';
import {
  Subscription,
  type SubscriptionInstanceOption,
  formatPhoneDisplay,
} from '@/components/subscriptions/subscriptions-types';

export type { PaymentConfirmationDraft };

interface SubscriptionActionModalsProps {
  confirmDelete: Subscription | null;
  onCloseDelete: () => void;
  onConfirmDelete: () => void;
  paymentDraft: PaymentConfirmationDraft | null;
  instances: SubscriptionInstanceOption[];
  onPatchPaymentDraft: (patch: Partial<PaymentConfirmationDraft>) => void;
  isConfirming: boolean;
  onClosePayment: () => void;
  onConfirmPayment: () => void;
}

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
            Excluir a assinatura de <strong>{sub.username}</strong> (
            {formatPhoneDisplay(sub.phone)})? Ela não receberá mais avisos de
            vencimento.
          </p>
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
          <button onClick={onConfirm} className="btn btn-danger">
            Excluir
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
  paymentDraft,
  instances,
  onPatchPaymentDraft,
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
      {paymentDraft && (
        <ConfirmPaymentModal
          draft={paymentDraft}
          instances={instances}
          onPatch={onPatchPaymentDraft}
          isConfirming={isConfirming}
          onClose={onClosePayment}
          onConfirm={onConfirmPayment}
        />
      )}
    </>
  );
}
