'use client';

import React from 'react';
import { BadgeCheck, Clock, MessageSquare, Send, Sparkles } from 'lucide-react';
import { getEffectiveSubscriptionStatus } from '@/lib/subscriptions-expiry';
import type { Contact } from './crm-types';

export interface FunnelStatusPillData {
  label: string;
  bg: string;
  color: string;
  border: string;
  icon: React.ReactNode;
}

function getSubscriptionPill(contact: Contact): FunnelStatusPillData | null {
  const sub = contact.crmSummary?.subscription;
  if (!sub) return null;
  const effectiveStatus = getEffectiveSubscriptionStatus(
    sub.status,
    sub.expiresAt
  );
  if (effectiveStatus === 'active') {
    return {
      label: `Assinou • ${sub.planName || sub.username}`,
      bg: 'rgba(16, 185, 129, 0.14)',
      color: '#34d399',
      border: 'rgba(16, 185, 129, 0.3)',
      icon: <BadgeCheck size={11} />,
    };
  }
  const expired =
    effectiveStatus === 'expired' ||
    new Date(sub.expiresAt).getTime() <= Date.now();
  if (expired) {
    return {
      label:
        effectiveStatus === 'expired'
          ? `Assinatura vencida • ${sub.username}`
          : `Teste vencido • ${sub.username}`,
      bg: 'rgba(249, 115, 22, 0.14)',
      color: '#fb923c',
      border: 'rgba(249, 115, 22, 0.32)',
      icon: <Clock size={11} />,
    };
  }
  return {
    label: `Em teste • ${sub.username}`,
    bg: 'rgba(139, 92, 246, 0.15)',
    color: '#c4b5fd',
    border: 'rgba(139, 92, 246, 0.32)',
    icon: <Sparkles size={11} />,
  };
}

export function getFunnelStatusPill(
  contact: Contact
): FunnelStatusPillData | null {
  if (contact.optOut || contact.tags.includes('opt-out')) {
    return {
      label: 'Opt-out / Perdido',
      bg: 'rgba(239, 68, 68, 0.12)',
      color: '#f87171',
      border: 'rgba(239, 68, 68, 0.25)',
      icon: null,
    };
  }

  const subPill = getSubscriptionPill(contact);
  if (subPill) return subPill;

  const s = contact.crmSummary;
  if (s?.campaignStatus === 'REPLIED') {
    return {
      label: s.lastCampaignName
        ? `Respondeu (${s.lastCampaignName})`
        : 'Respondeu no WhatsApp',
      bg: 'rgba(245, 158, 11, 0.14)',
      color: '#fbbf24',
      border: 'rgba(245, 158, 11, 0.3)',
      icon: <MessageSquare size={11} />,
    };
  }
  if (s?.campaignStatus === 'READ') {
    return {
      label: s.lastCampaignName
        ? `Visualizou • ${s.lastCampaignName}`
        : 'Mensagem visualizada',
      bg: 'rgba(14, 165, 233, 0.14)',
      color: '#38bdf8',
      border: 'rgba(14, 165, 233, 0.3)',
      icon: <Send size={11} />,
    };
  }
  if (s?.campaignStatus === 'DELIVERED' || s?.campaignStatus === 'SENT') {
    return {
      label: s.lastCampaignName
        ? `Recebeu • ${s.lastCampaignName}`
        : 'Recebeu mensagem',
      bg: 'rgba(59, 130, 246, 0.12)',
      color: '#93c5fd',
      border: 'rgba(59, 130, 246, 0.28)',
      icon: <Send size={11} />,
    };
  }
  return null;
}

export function KanbanCardStatusPill({
  pill,
}: {
  pill: FunnelStatusPillData | null;
}) {
  if (!pill) return null;
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.3rem',
        fontSize: '0.68rem',
        fontWeight: 600,
        padding: '0.16rem 0.48rem',
        borderRadius: '6px',
        backgroundColor: pill.bg,
        color: pill.color,
        border: `1px solid ${pill.border}`,
        marginBottom: '0.45rem',
        maxWidth: '100%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {pill.icon}
      <span
        style={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {pill.label}
      </span>
    </div>
  );
}
