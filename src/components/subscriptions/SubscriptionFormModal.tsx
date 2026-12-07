import React from 'react';
import { CalendarClock, X, Check, AlertTriangle } from 'lucide-react';
import {
  Subscription,
  SubscriptionFormState,
} from '@/components/subscriptions/subscriptions-types';

interface SubscriptionFormModalProps {
  isOpen: boolean;
  editing: Subscription | null;
  form: SubscriptionFormState;
  onPatchForm: (patch: Partial<SubscriptionFormState>) => void;
  errorMsg: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

const LABEL_STYLE = {
  fontSize: '0.82rem',
  fontWeight: 600,
  color: '#cbd5e1',
  display: 'block',
  marginBottom: '0.35rem',
};

export function SubscriptionFormModal({
  isOpen,
  editing,
  form,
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
          maxWidth: '600px',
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
              padding: '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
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
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1rem',
              }}
            >
              <div>
                <label style={LABEL_STYLE}>Telefone (WhatsApp) *</label>
                <input
                  value={form.phone}
                  onChange={(e) => onPatchForm({ phone: e.target.value })}
                  placeholder="5516999999999"
                  className="input-control"
                  required
                />
              </div>
              <div>
                <label style={LABEL_STYLE}>Painel *</label>
                <select
                  value={form.panel}
                  onChange={(e) => onPatchForm({ panel: e.target.value })}
                  className="input-control"
                >
                  <option value="painel_plus">Painel Plus</option>
                  <option value="smartplay">SmartPlay</option>
                </select>
              </div>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1rem',
              }}
            >
              <div>
                <label style={LABEL_STYLE}>Usuário (login do painel) *</label>
                <input
                  value={form.username}
                  onChange={(e) => onPatchForm({ username: e.target.value })}
                  placeholder="ex.: 186936722"
                  className="input-control"
                  required
                />
              </div>
              <div>
                <label style={LABEL_STYLE}>Plano</label>
                <input
                  value={form.planName}
                  onChange={(e) => onPatchForm({ planName: e.target.value })}
                  placeholder="ex.: Mensal 1 tela"
                  className="input-control"
                />
              </div>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1rem',
              }}
            >
              <div>
                <label style={LABEL_STYLE}>Conexões</label>
                <input
                  type="number"
                  min={1}
                  value={form.connections}
                  onChange={(e) => onPatchForm({ connections: e.target.value })}
                  placeholder="1"
                  className="input-control"
                />
              </div>
              <div>
                <label style={LABEL_STYLE}>Status *</label>
                <select
                  value={form.status}
                  onChange={(e) => onPatchForm({ status: e.target.value })}
                  className="input-control"
                >
                  <option value="trial">Teste</option>
                  <option value="active">Ativo</option>
                  <option value="expired">Vencido</option>
                </select>
              </div>
            </div>
            <div>
              <label style={LABEL_STYLE}>Vencimento *</label>
              <input
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e) => onPatchForm({ expiresAt: e.target.value })}
                className="input-control"
                required
              />
              <p
                style={{
                  fontSize: '0.78rem',
                  color: '#94a3b8',
                  marginTop: '0.35rem',
                }}
              >
                Só assinaturas <strong>Ativas</strong> recebem o aviso
                automático, 3 dias antes do vencimento. Para converter um teste
                em assinatura paga, mude o status para Ativo e ajuste o
                vencimento.
              </p>
            </div>
            <div>
              <label style={LABEL_STYLE}>Link de pagamento (renovação)</label>
              <input
                value={form.payUrl}
                onChange={(e) => onPatchForm({ payUrl: e.target.value })}
                placeholder="https://painelplus.site/#/checkout/..."
                className="input-control"
              />
              <p
                style={{
                  fontSize: '0.78rem',
                  color: '#94a3b8',
                  marginTop: '0.35rem',
                }}
              >
                É o link que vai no aviso de vencimento. Pagar por ele renova o
                mesmo usuário no painel.
              </p>
            </div>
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
