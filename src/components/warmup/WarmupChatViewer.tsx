'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import EditWarmupModal from './EditWarmupModal';
import {
  WarmupChatCampaign,
  WarmupChatLog,
  WarmupContactInfo,
} from '@/components/warmup/WarmupChatPrimitives';
import { WarmupChatHeader } from '@/components/warmup/WarmupChatHeader';
import { WarmupChatMessages } from '@/components/warmup/WarmupChatMessages';

import { getCampaignChipConnectivity } from '@/components/warmup/warmup-chip-status';
import type { WhatsAppInst } from '@/components/warmup/warmup-page-types';

interface Props {
  campaignId: string;
  instances?: WhatsAppInst[];
  onClose: () => void;
  onStatusChange?: () => void;
}

export default function WarmupChatViewer({
  campaignId,
  instances = [],
  onClose,
  onStatusChange,
}: Props) {
  const [logs, setLogs] = useState<WarmupChatLog[]>([]);
  const [campaign, setCampaign] = useState<WarmupChatCampaign | null>(null);
  const [contactInfo, setContactInfo] = useState<WarmupContactInfo | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const fetchContactInfo = useCallback(
    async (camp: WarmupChatCampaign) => {
      const phone = camp.targetPhone;
      if (!phone || phone === 'STATUS') return;
      try {
        const res = await fetch(
          `/api/warmup/${campaignId}/contact-info?phone=${encodeURIComponent(phone)}`
        );
        if (res.ok) {
          const info = await res.json();
          setContactInfo(info);
        }
      } catch {}
    },
    [campaignId]
  );

  const fetchData = useCallback(async () => {
    try {
      const [logsRes, campRes] = await Promise.all([
        fetch(`/api/warmup/${campaignId}/logs`),
        fetch('/api/warmup'),
      ]);

      if (logsRes.ok) setLogs(await logsRes.json());
      if (campRes.ok) {
        const all = await campRes.json();
        const found = all.find((c: WarmupChatCampaign) => c.id === campaignId);
        if (found) {
          setCampaign(found);
          if (!contactInfo) fetchContactInfo(found);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [campaignId, contactInfo, fetchContactInfo]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 6000);
    return () => clearInterval(interval);
  }, [campaignId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleAction = async (action: 'pause' | 'resume' | 'stop') => {
    if (
      !confirm(
        `Confirmar: ${action === 'pause' ? 'pausar' : action === 'resume' ? 'retomar' : 'encerrar'} campanha?`
      )
    ) {
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch(`/api/warmup/${campaignId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await fetchData();
        onStatusChange?.();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Não foi possível executar esta ação.');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        'Remover campanha permanentemente? Todos os logs serão apagados.'
      )
    )
      return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/warmup/${campaignId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        onStatusChange?.();
        onClose();
      }
    } finally {
      setActionLoading(false);
    }
  };

  const sourceInstance = campaign?.sourceInstance || '';

  const unrepliedCount = (() => {
    let count = 0;
    for (let i = logs.length - 1; i >= 0; i--) {
      if (logs[i].fromInstance !== sourceInstance) break;
      if (logs[i].status !== 'FAILED') count++;
    }
    return count;
  })();

  const displayName =
    contactInfo?.name ||
    contactInfo?.groupSubject ||
    campaign?.name ||
    campaign?.targetPhone ||
    'Aquecimento';
  const subTitle = contactInfo?.groupSubject || campaign?.targetPhone || '';

  const groupedLogs: { date: string; messages: WarmupChatLog[] }[] = [];
  for (const log of logs) {
    const date = new Date(log.createdAt).toLocaleDateString('pt-BR');
    const last = groupedLogs[groupedLogs.length - 1];
    if (!last || last.date !== date)
      groupedLogs.push({ date, messages: [log] });
    else last.messages.push(log);
  }

  const connectivity = campaign
    ? getCampaignChipConnectivity(
        {
          sourceInstance: campaign.sourceInstance,
          targetInstance: campaign.targetInstance,
          isGroup: campaign.isGroup,
        },
        instances
      )
    : { canResume: true, badgeLabel: '', tooltip: '', offlineChips: [] };

  return (
    <div className="modal-overlay">
      <div
        className="modal-content"
        style={{
          maxWidth: '600px',
          height: '88vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
        }}
      >
        <WarmupChatHeader
          campaign={campaign}
          contactInfo={contactInfo}
          displayName={displayName}
          subTitle={subTitle}
          loading={loading}
          actionLoading={actionLoading}
          chipOnline={instances.length === 0 ? true : connectivity.canResume}
          offlineLabel={connectivity.badgeLabel}
          offlineTooltip={connectivity.tooltip}
          unrepliedCount={unrepliedCount}
          totalLogsCount={logs.length}
          onAction={handleAction}
          onEdit={() => setIsEditing(true)}
          onDelete={handleDelete}
          onClose={onClose}
        />

        <WarmupChatMessages
          groupedLogs={groupedLogs}
          loading={loading}
          hasLogs={logs.length > 0}
          sourceInstance={sourceInstance}
          contactInfo={contactInfo}
          endRef={endRef}
        />
      </div>

      {isEditing && (
        <EditWarmupModal
          campaignId={campaignId}
          onClose={() => setIsEditing(false)}
          onUpdated={() => {
            setIsEditing(false);
            fetchData();
            onStatusChange?.();
          }}
        />
      )}
    </div>
  );
}
