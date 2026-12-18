'use client';

import React from 'react';
import {
  PAID_DURATION_OPTIONS,
  SCREEN_OPTIONS,
  SubscriptionFormState,
  type SubscriptionInstanceOption,
  TRIAL_DURATION_OPTIONS,
  buildPlanLabel,
  computeExpiresAtFromPreset,
} from '@/components/subscriptions/subscriptions-types';

const LABEL_STYLE = {
  fontSize: '0.8rem',
  fontWeight: 600,
  color: '#cbd5e1',
  display: 'block',
  marginBottom: '0.35rem',
};

function pillButtonStyle(active: boolean) {
  return {
    padding: '0.42rem 0.75rem',
    borderRadius: '8px',
    fontSize: '0.82rem',
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
    border: active
      ? '1px solid rgba(59, 130, 246, 0.75)'
      : '1px solid rgba(255, 255, 255, 0.12)',
    background: active
      ? 'rgba(59, 130, 246, 0.22)'
      : 'rgba(255, 255, 255, 0.04)',
    color: active ? '#93c5fd' : '#cbd5e1',
    transition: 'all 0.15s ease',
  };
}

export function SubscriptionIdentityFields({
  form,
  onPatchForm,
}: {
  form: SubscriptionFormState;
  onPatchForm: (patch: Partial<SubscriptionFormState>) => void;
}) {
  return (
    <>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.9rem',
        }}
      >
        <div>
          <label style={LABEL_STYLE}>Nome do cliente</label>
          <input
            value={form.name}
            onChange={(e) => onPatchForm({ name: e.target.value })}
            placeholder="ex.: Thiago Assis"
            className="input-control"
          />
        </div>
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
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: '0.9rem',
        }}
      >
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
        <div>
          <label style={LABEL_STYLE}>Usuário (login) *</label>
          <input
            value={form.username}
            onChange={(e) => onPatchForm({ username: e.target.value })}
            placeholder="ex.: 186936722"
            className="input-control"
            required
          />
        </div>
        <div>
          <label style={LABEL_STYLE}>Status *</label>
          <select
            value={form.status}
            onChange={(e) => {
              const nextStatus = e.target.value;
              const nextPreset = nextStatus === 'trial' ? '3h' : '1m';
              const nextExpires = computeExpiresAtFromPreset(nextPreset);
              onPatchForm({
                status: nextStatus,
                durationPreset: nextPreset,
                expiresAt: nextExpires || form.expiresAt,
                planName: buildPlanLabel(nextPreset, form.connections),
              });
            }}
            className="input-control"
          >
            <option value="active">Ativo (Assinante)</option>
            <option value="trial">Teste</option>
            <option value="expired">Vencido</option>
          </select>
        </div>
      </div>
    </>
  );
}

export function SubscriptionPlanSelectors({
  form,
  onPatchForm,
}: {
  form: SubscriptionFormState;
  onPatchForm: (patch: Partial<SubscriptionFormState>) => void;
}) {
  const durationOptions =
    form.status === 'trial' ? TRIAL_DURATION_OPTIONS : PAID_DURATION_OPTIONS;

  const handleSelectDuration = (key: string) => {
    if (key === 'custom') {
      onPatchForm({ durationPreset: 'custom' });
      return;
    }
    const nextExpires = computeExpiresAtFromPreset(key);
    onPatchForm({
      durationPreset: key,
      expiresAt: nextExpires || form.expiresAt,
      planName: buildPlanLabel(key, form.connections),
    });
  };

  const handleSelectScreens = (count: number) => {
    const nextConns = String(count);
    const nextPlanName =
      form.durationPreset !== 'custom'
        ? buildPlanLabel(form.durationPreset, nextConns)
        : form.planName;
    onPatchForm({ connections: nextConns, planName: nextPlanName });
  };

  return (
    <>
      <div>
        <label style={LABEL_STYLE}>
          {form.status === 'trial' ? 'Tempo do teste' : 'Tempo do plano'}
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {durationOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => handleSelectDuration(opt.key)}
              style={pillButtonStyle(form.durationPreset === opt.key)}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleSelectDuration('custom')}
            style={pillButtonStyle(form.durationPreset === 'custom')}
          >
            Personalizado
          </button>
        </div>
      </div>

      <div>
        <label style={LABEL_STYLE}>Quantas telas</label>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.45rem',
            alignItems: 'center',
          }}
        >
          {SCREEN_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => handleSelectScreens(count)}
              style={pillButtonStyle(Number(form.connections) === count)}
            >
              {count} {count === 1 ? 'tela' : 'telas'}
            </button>
          ))}
          <input
            type="number"
            min={1}
            max={20}
            value={form.connections}
            onChange={(e) => {
              const val = e.target.value;
              onPatchForm({
                connections: val,
                planName:
                  form.durationPreset !== 'custom'
                    ? buildPlanLabel(form.durationPreset, val)
                    : form.planName,
              });
            }}
            placeholder="Outro"
            className="input-control"
            style={{
              width: 84,
              padding: '0.38rem 0.6rem',
              fontSize: '0.82rem',
            }}
            title="Quantidade personalizada de telas"
          />
        </div>
      </div>
    </>
  );
}

export function SubscriptionBillingFields({
  form,
  instances = [],
  onPatchForm,
}: {
  form: SubscriptionFormState;
  instances?: SubscriptionInstanceOption[];
  onPatchForm: (patch: Partial<SubscriptionFormState>) => void;
}) {
  const selectedChip = form.preferredInstanceName || '';
  return (
    <>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.9rem',
        }}
      >
        <div>
          <label style={LABEL_STYLE}>Nome do plano (exibido)</label>
          <input
            value={form.planName}
            onChange={(e) => onPatchForm({ planName: e.target.value })}
            placeholder="ex.: 1 mês — 1 tela"
            className="input-control"
          />
        </div>
        <div>
          <label style={LABEL_STYLE}>Vencimento *</label>
          <input
            type="datetime-local"
            value={form.expiresAt}
            onChange={(e) =>
              onPatchForm({
                expiresAt: e.target.value,
                durationPreset: 'custom',
              })
            }
            className="input-control"
            required
          />
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.9rem',
        }}
      >
        <div>
          <label style={LABEL_STYLE}>Link de pagamento (renovação)</label>
          <input
            value={form.payUrl}
            onChange={(e) => onPatchForm({ payUrl: e.target.value })}
            placeholder="https://painelplus.site/#/checkout/..."
            className="input-control"
          />
        </div>
        <div>
          <label style={LABEL_STYLE}>Chip para notificações</label>
          <select
            value={selectedChip}
            onChange={(e) =>
              onPatchForm({ preferredInstanceName: e.target.value })
            }
            className="input-control"
          >
            <option value="">Automático (conversa / oficial)</option>
            {instances.map((inst) => (
              <option key={inst.name} value={inst.name}>
                {inst.name}
                {inst.isOfficial ? ' (Oficial)' : ''}
                {inst.status !== 'CONNECTED' ? ' (Desconectado)' : ''}
              </option>
            ))}
            {selectedChip &&
              !instances.some((i) => i.name === selectedChip) && (
                <option value={selectedChip}>
                  {selectedChip} (não encontrado)
                </option>
              )}
          </select>
        </div>
      </div>
      <p
        style={{
          fontSize: '0.76rem',
          color: '#94a3b8',
          marginTop: '-0.45rem',
        }}
      >
        As notificações automáticas saem pelo chip em que o lead conversou (ou
        pelo chip escolhido ao lado).
      </p>
    </>
  );
}
