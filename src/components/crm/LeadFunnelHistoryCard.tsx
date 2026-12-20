'use client';

import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { getEffectiveSubscriptionStatus } from '@/lib/subscriptions-expiry';
import type { Contact } from './crm-types';

export function LeadFunnelHistoryCard({ lead }: { lead: Contact }) {
  const [recoveryMsg, setRecoveryMsg] = useState('');
  const [showRecoveryBox, setShowRecoveryBox] = useState(false);
  const [sendingRecovery, setSendingRecovery] = useState(false);
  const [recoveryFeedback, setRecoveryFeedback] = useState<string | null>(null);

  const summary = lead.crmSummary;
  if (
    !summary?.lastCampaignName &&
    !summary?.subscription &&
    !summary?.lastInboundText
  ) {
    return null;
  }

  const handleSendRecovery = async () => {
    setSendingRecovery(true);
    setRecoveryFeedback(null);
    try {
      const res = await fetch('/api/crm/remarketing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SEND_RECOVERY_MESSAGE',
          contactId: lead.id,
          message: recoveryMsg.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setRecoveryFeedback(
          `Mensagem enviada via ${data.instanceName || 'WhatsApp'}!`
        );
        setShowRecoveryBox(false);
        setRecoveryMsg('');
      } else {
        setRecoveryFeedback(data.message || 'Erro ao enviar recuperação.');
      }
    } catch {
      setRecoveryFeedback('Erro de conexão ao enviar mensagem.');
    } finally {
      setSendingRecovery(false);
    }
  };

  return (
    <div
      style={{
        padding: '0.85rem 1.5rem',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        background: 'rgba(255,255,255,0.015)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.4rem',
        fontSize: '0.78rem',
      }}
    >
      <div style={{ fontWeight: 700, color: '#cbd5e1' }}>
        Histórico no Funil
      </div>
      {summary?.lastCampaignName && (
        <div style={{ color: '#93c5fd' }}>
          📣 Disparo: {summary.lastCampaignName} ({summary.campaignStatus})
        </div>
      )}
      {summary?.lastInboundText && (
        <div style={{ color: '#fde68a' }}>
          💬 Última resposta: “{summary.lastInboundText}”
        </div>
      )}
      {summary?.subscription &&
        (() => {
          const effectiveStatus = getEffectiveSubscriptionStatus(
            summary.subscription.status,
            summary.subscription.expiresAt
          );
          const subLabel =
            effectiveStatus === 'active'
              ? 'Assinatura ativa'
              : effectiveStatus === 'expired'
                ? 'Assinatura vencida'
                : 'Teste';
          return (
            <div style={{ color: '#c4b5fd' }}>
              📺 {subLabel}: <strong>{summary.subscription.username}</strong> •{' '}
              {summary.subscription.planName || summary.subscription.panel}{' '}
              (vence{' '}
              {new Date(summary.subscription.expiresAt).toLocaleString('pt-BR')}
              )
            </div>
          );
        })()}
      {!lead.optOut &&
        (!summary?.subscription ||
          getEffectiveSubscriptionStatus(
            summary.subscription.status,
            summary.subscription.expiresAt
          ) !== 'active') && (
          <div style={{ marginTop: '0.35rem' }}>
            <button
              type="button"
              onClick={() => setShowRecoveryBox((v) => !v)}
              className="btn btn-secondary"
              style={{
                width: '100%',
                fontSize: '0.78rem',
                padding: '0.45rem 0.7rem',
                borderColor: 'rgba(249, 115, 22, 0.35)',
                color: '#fdba74',
                justifyContent: 'center',
                gap: '0.4rem',
              }}
            >
              <Send size={13} />
              Enviar Recuperação / Remarketing 1-a-1
            </button>
            {showRecoveryBox && (
              <div
                style={{
                  marginTop: '0.5rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                }}
              >
                <textarea
                  rows={3}
                  className="input-control"
                  placeholder="Deixe em branco para usar a mensagem automática com link de renovação..."
                  value={recoveryMsg}
                  onChange={(e) => setRecoveryMsg(e.target.value)}
                  style={{ fontSize: '0.78rem' }}
                />
                <button
                  type="button"
                  disabled={sendingRecovery}
                  onClick={handleSendRecovery}
                  className="btn btn-primary"
                  style={{ fontSize: '0.78rem', padding: '0.42rem' }}
                >
                  {sendingRecovery ? 'Enviando...' : 'Disparar Agora'}
                </button>
              </div>
            )}
            {recoveryFeedback && (
              <div
                style={{
                  marginTop: '0.35rem',
                  fontSize: '0.74rem',
                  color: '#34d399',
                }}
              >
                {recoveryFeedback}
              </div>
            )}
          </div>
        )}
    </div>
  );
}
