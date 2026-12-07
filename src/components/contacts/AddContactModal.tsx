'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Bell, BellOff, Check, X } from 'lucide-react';
import { TagsInput, Toggle } from './ContactsPrimitives';
import { WhatsAppCheckField } from './WhatsAppCheckField';
import type {
  ContactGroup,
  PhoneCheckResult,
  WAInstance,
} from './contacts-types';

export function AddContactModal({
  groups,
  instances,
  onClose,
  onSaved,
}: {
  groups: ContactGroup[];
  instances: WAInstance[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<{
    name: string;
    phone: string;
    tags: string[];
    groupId: string;
    optOut: boolean;
  }>({ name: '', phone: '', tags: [], groupId: '', optOut: false });
  const [phoneCheckResult, setPhoneCheckResult] =
    useState<PhoneCheckResult | null>(null);
  const [phoneCheckLoading, setPhoneCheckLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const phone = form.phone.trim();
    if (!phone || phone.replace(/\D/g, '').length < 8) {
      setPhoneCheckResult(null);
      return;
    }
    setPhoneCheckLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/contacts/check-phone?phone=${encodeURIComponent(phone)}`
        );
        setPhoneCheckResult(await res.json());
      } catch {
        setPhoneCheckResult(null);
      } finally {
        setPhoneCheckLoading(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [form.phone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.phone) return;
    setIsSubmitting(true);
    try {
      const tagsArray = Array.from(
        new Set(form.tags.map((t) => t.trim()).filter(Boolean))
      );
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          tags: tagsArray,
          groupId: form.groupId || null,
          optOut: form.optOut,
        }),
      });
      if (res.ok) onSaved();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <h3 className="modal-title">Novo Contato</h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Nome (Opcional)</label>
              <input
                type="text"
                className="input-control"
                placeholder="Nome do cliente"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Telefone (Obrigatório)</label>
              <input
                type="text"
                className="input-control"
                placeholder="DDI + DDD + Número (ex: 5511999999999)"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
                style={{
                  borderColor: phoneCheckResult?.exists
                    ? 'rgba(234,179,8,0.6)'
                    : phoneCheckResult && !phoneCheckResult.exists
                      ? 'rgba(34,197,94,0.5)'
                      : undefined,
                }}
              />
              {phoneCheckLoading && (
                <div
                  style={{
                    marginTop: '0.4rem',
                    fontSize: '0.8rem',
                    color: '#6b7280',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <div
                    style={{
                      width: 12,
                      height: 12,
                      border: '2px solid rgba(255,255,255,0.1)',
                      borderTopColor: '#9ca3af',
                      borderRadius: '50%',
                      animation: 'spin 0.8s linear infinite',
                    }}
                  />
                  Verificando número...
                </div>
              )}
              {!phoneCheckLoading && phoneCheckResult?.exists && (
                <div
                  style={{
                    marginTop: '0.5rem',
                    padding: '0.6rem 0.9rem',
                    borderRadius: 8,
                    background: 'rgba(234,179,8,0.08)',
                    border: '1px solid rgba(234,179,8,0.3)',
                    fontSize: '0.8rem',
                    color: '#fbbf24',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      fontWeight: 600,
                      marginBottom: '0.25rem',
                    }}
                  >
                    <AlertCircle size={13} /> Número já cadastrado
                  </div>
                  <div style={{ color: '#9ca3af', lineHeight: 1.5 }}>
                    Nome:{' '}
                    <strong style={{ color: '#e5e7eb' }}>
                      {phoneCheckResult.contact?.name || 'Sem nome'}
                    </strong>
                    {phoneCheckResult.contact?.group && (
                      <span>
                        {' '}
                        · Grupo:{' '}
                        <strong style={{ color: '#e5e7eb' }}>
                          {phoneCheckResult.contact.group.name}
                        </strong>
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      marginTop: '0.3rem',
                      fontSize: '0.75rem',
                      color: '#6b7280',
                    }}
                  >
                    Salvar irá{' '}
                    <strong style={{ color: '#fbbf24' }}>atualizar</strong> o
                    contato existente.
                  </div>
                </div>
              )}
              {!phoneCheckLoading &&
                phoneCheckResult &&
                !phoneCheckResult.exists && (
                  <div
                    style={{
                      marginTop: '0.4rem',
                      fontSize: '0.8rem',
                      color: '#22c55e',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                    }}
                  >
                    <Check size={12} /> Número disponível
                  </div>
                )}
            </div>

            {form.phone.replace(/\D/g, '').length >= 8 && (
              <WhatsAppCheckField phone={form.phone} instances={instances} />
            )}

            <div className="form-group">
              <label className="form-label">Grupo</label>
              <select
                className="input-control"
                value={form.groupId}
                onChange={(e) => setForm({ ...form, groupId: e.target.value })}
              >
                <option value="">Sem grupo</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Tags</label>
              <TagsInput
                value={form.tags}
                onChange={(tags) => setForm({ ...form, tags })}
                placeholder="vip, cliente, novo"
              />
            </div>
            <div className="form-group">
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <Toggle
                  checked={form.optOut}
                  onChange={() => setForm({ ...form, optOut: !form.optOut })}
                />
                <span
                  style={{
                    fontSize: '0.875rem',
                    color: form.optOut ? '#ef4444' : '#9ca3af',
                  }}
                >
                  {form.optOut ? (
                    <>
                      <BellOff
                        size={13}
                        style={{ display: 'inline', marginRight: '0.3rem' }}
                      />
                      Opt-Out (não receberá mensagens)
                    </>
                  ) : (
                    <>
                      <Bell
                        size={13}
                        style={{ display: 'inline', marginRight: '0.3rem' }}
                      />
                      Ativo
                    </>
                  )}
                </span>
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Salvando...' : 'Salvar Contato'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
