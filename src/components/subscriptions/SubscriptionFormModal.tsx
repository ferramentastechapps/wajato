'use client';

import React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Megaphone,
  X,
} from 'lucide-react';
import {
  SubscriptionBillingFields,
  SubscriptionIdentityFields,
  SubscriptionPlanSelectors,
} from '@/components/subscriptions/SubscriptionFormFields';
import type {
  Subscription,
  SubscriptionFormState,
  SubscriptionInstanceOption,
} from '@/components/subscriptions/subscriptions-types';

interface SubscriptionFormModalProps {
  isOpen: boolean;
  editing: Subscription | null;
  form: SubscriptionFormState;
  instances: SubscriptionInstanceOption[];
  onPatchForm: (patch: Partial<SubscriptionFormState>) => void;
  errorMsg: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function SubscriptionFormModal({
  isOpen,
  editing,
  form,
  instances,
  onPatchForm,
  errorMsg,
  isSubmitting,
  onClose,
  onSubmit,
}: SubscriptionFormModalProps) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 1000 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '640px',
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
            <CalendarClock size={18} />{' '}
            {editing ? 'Editar Assinatura' : 'Nova Assinatura'}
          </h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <form onSubmit={onSubmit}>
          <div
            className="modal-body"
            style={{
              padding: '1.35rem 1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.95rem',
            }}
          >
            {form.campaignHint && (
              <div
                style={{
                  padding: '0.6rem 0.85rem',
                  background: 'rgba(168, 85, 247, 0.14)',
                  border: '1px solid rgba(168, 85, 247, 0.35)',
                  borderRadius: '0.5rem',
                  color: '#e9d5ff',
                  fontSize: '0.84rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <Megaphone size={15} />
                <span>
                  Cliente vindo do disparo: <strong>{form.campaignHint}</strong>
                </span>
              </div>
            )}

            {errorMsg && (
              <div
                style={{
                  padding: '0.75rem',
                  background: 'rgba(239,68,68,0.1)',
                  border: '1px solid rgba(239,68,68,0.3)',
                  borderRadius: '0.5rem',
                  color: '#fca5a5',
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <AlertTriangle size={16} /> {errorMsg}
              </div>
            )}

            <SubscriptionIdentityFields form={form} onPatchForm={onPatchForm} />
            <SubscriptionPlanSelectors form={form} onPatchForm={onPatchForm} />
            <SubscriptionBillingFields
              form={form}
              instances={instances}
              onPatchForm={onPatchForm}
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
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              <Check size={16} /> {isSubmitting ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
