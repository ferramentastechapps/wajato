'use client';

import React from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  CheckCircle2,
  Megaphone,
  MessageCircle,
  UserCheck,
} from 'lucide-react';
import {
  type CampaignLead,
  type Subscription,
  type SubscriptionInstanceOption,
  formatDateTimeBR,
  formatPhoneDisplay,
  isPhoneLikeName,
} from '@/components/subscriptions/subscriptions-types';
import { SubscriptionsTable } from '@/components/subscriptions/SubscriptionsTable';

interface CampaignLeadsPanelProps {
  loading: boolean;
  leads: CampaignLead[];
  convertedSubscriptions: Subscription[];
  instances: SubscriptionInstanceOption[];
  onMarkLeadSignedUp: (lead: CampaignLead) => void;
  onConfirmPayment: (sub: Subscription) => void;
  onSendNotice: (sub: Subscription) => void;
  sendingNoticeId: string | null;
  onChangeInstance: (sub: Subscription, instanceName: string) => void;
  updatingInstanceId: string | null;
  onEdit: (sub: Subscription) => void;
  onRequestDelete: (sub: Subscription) => void;
  onCreate: () => void;
}

function CampaignLeadBadges({ lead }: { lead: CampaignLead }) {
  const sub = lead.latestSubscription;
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.4rem',
        fontSize: '0.76rem',
        color: 'var(--text-secondary)',
      }}
    >
      {lead.repliedAt && (
        <span
          style={{
            padding: '0.15rem 0.5rem',
            borderRadius: '6px',
            background: 'rgba(255,255,255,0.05)',
          }}
        >
          Respondeu: {formatDateTimeBR(lead.repliedAt)}
        </span>
      )}
      {sub ? (
        <span
          style={{
            padding: '0.15rem 0.5rem',
            borderRadius: '6px',
            background: 'rgba(59, 130, 246, 0.14)',
            color: '#93c5fd',
          }}
        >
          {sub.status === 'trial' ? 'Gerou teste' : 'Assinatura vencida'} •{' '}
          {sub.panel === 'painel_plus' ? 'Painel Plus' : 'SmartPlay'} (
          {sub.username})
        </span>
      ) : (
        <span
          style={{
            padding: '0.15rem 0.5rem',
            borderRadius: '6px',
            background: 'rgba(245, 158, 11, 0.12)',
            color: '#fcd34d',
          }}
        >
          Sem teste / cadastro ainda
        </span>
      )}
      {lead.stage && (
        <span
          style={{
            padding: '0.15rem 0.5rem',
            borderRadius: '6px',
            background: `${lead.stage.color}20`,
            color: lead.stage.color,
          }}
        >
          {lead.stage.name}
        </span>
      )}
    </div>
  );
}

function CampaignLeadCard({
  lead,
  onMarkSignedUp,
}: {
  lead: CampaignLead;
  onMarkSignedUp: (lead: CampaignLead) => void;
}) {
  const hasRealName = !isPhoneLikeName(lead.name);

  return (
    <div
      className="card-glass"
      style={{
        padding: '1rem 1.15rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        borderLeft: '3px solid #a855f7',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '0.75rem',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: '0.96rem',
              color: hasRealName
                ? 'var(--text-primary)'
                : 'var(--text-secondary)',
              fontStyle: hasRealName ? 'normal' : 'italic',
            }}
          >
            {hasRealName ? lead.name : 'Sem nome cadastrado'}
          </div>
          <div
            style={{
              fontSize: '0.8rem',
              color: 'var(--text-muted)',
              fontFamily: 'monospace',
              marginTop: '0.15rem',
            }}
          >
            {formatPhoneDisplay(lead.phone)}
          </div>
        </div>

        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 600,
            padding: '0.2rem 0.55rem',
            borderRadius: '999px',
            background: 'rgba(168, 85, 247, 0.16)',
            color: '#d8b4fe',
            border: '1px solid rgba(168, 85, 247, 0.3)',
            whiteSpace: 'nowrap',
          }}
        >
          📣 {lead.campaignName}
        </span>
      </div>

      <CampaignLeadBadges lead={lead} />

      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          marginTop: 'auto',
          paddingTop: '0.25rem',
        }}
      >
        <button
          type="button"
          onClick={() => onMarkSignedUp(lead)}
          className="btn btn-primary"
          style={{
            flex: 1,
            padding: '0.48rem 0.75rem',
            fontSize: '0.82rem',
            justifyContent: 'center',
            background: '#10b981',
          }}
        >
          <BadgeCheck size={15} /> Colocar que Assinou
        </button>
        <Link
          href={`/chat?phone=${encodeURIComponent(lead.phone)}`}
          className="btn btn-secondary"
          style={{ padding: '0.48rem 0.7rem', fontSize: '0.82rem' }}
          title="Abrir conversa no Chat"
        >
          <MessageCircle size={15} /> Chat
        </Link>
      </div>
    </div>
  );
}

export function CampaignLeadsPanel({
  loading,
  leads,
  convertedSubscriptions,
  instances,
  onMarkLeadSignedUp,
  onConfirmPayment,
  onSendNotice,
  sendingNoticeId,
  onChangeInstance,
  updatingInstanceId,
  onEdit,
  onRequestDelete,
  onCreate,
}: CampaignLeadsPanelProps) {
  if (loading) {
    return (
      <div
        className="card-glass"
        style={{ padding: '3rem', textAlign: 'center', color: '#9ca3af' }}
      >
        Carregando leads dos disparos...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h2
          style={{
            fontSize: '1.02rem',
            fontWeight: 700,
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            marginBottom: '0.75rem',
          }}
        >
          <Megaphone size={17} style={{ color: '#c084fc' }} />
          Clientes que responderam aos disparos e ainda não assinaram (
          {leads.length})
        </h2>

        {leads.length === 0 ? (
          <div
            className="card-glass"
            style={{
              padding: '2.25rem',
              textAlign: 'center',
              color: 'var(--text-secondary)',
            }}
          >
            <UserCheck
              size={34}
              style={{ margin: '0 auto 0.65rem', opacity: 0.5 }}
            />
            <p style={{ fontWeight: 600 }}>
              Nenhum lead pendente dos disparos no momento.
            </p>
            <p style={{ fontSize: '0.84rem', marginTop: '0.35rem' }}>
              Quando alguém responder a uma campanha de disparo, aparece aqui
              para você marcar que assinou com 1 clique.
            </p>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
              gap: '0.9rem',
            }}
          >
            {leads.map((lead) => (
              <CampaignLeadCard
                key={lead.contactId}
                lead={lead}
                onMarkSignedUp={onMarkLeadSignedUp}
              />
            ))}
          </div>
        )}
      </div>

      <div>
        <h2
          style={{
            fontSize: '1.02rem',
            fontWeight: 700,
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            marginBottom: '0.75rem',
          }}
        >
          <CheckCircle2 size={17} style={{ color: '#10b981' }} />
          Assinaturas com origem em disparos ({convertedSubscriptions.length})
        </h2>
        <SubscriptionsTable
          loading={false}
          subscriptions={convertedSubscriptions}
          instances={instances}
          onCreate={onCreate}
          onConfirmPayment={onConfirmPayment}
          onSendNotice={onSendNotice}
          sendingNoticeId={sendingNoticeId}
          onChangeInstance={onChangeInstance}
          updatingInstanceId={updatingInstanceId}
          onEdit={onEdit}
          onRequestDelete={onRequestDelete}
        />
      </div>
    </div>
  );
}
