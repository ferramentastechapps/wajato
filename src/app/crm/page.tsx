'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { getEffectiveSubscriptionStatus } from '@/lib/subscriptions-expiry';
import type { Contact, FunnelQuickFilter } from '@/components/crm/crm-types';
import { findTargetStageIdForQuickFilter } from '@/components/crm/crm-helpers';
import { useCrmData } from '@/components/crm/useCrmData';
import { CrmKpiHeader } from '@/components/crm/CrmKpiHeader';
import { CrmToolbar } from '@/components/crm/CrmToolbar';
import { StageConfigPanel } from '@/components/crm/StageConfigPanel';
import {
  KanbanBoard,
  type KanbanScrollTarget,
} from '@/components/crm/KanbanBoard';
import { LeadDetailDrawer } from '@/components/crm/LeadDetailDrawer';
import { NewLeadModal } from '@/components/crm/NewLeadModal';
import { RemarketingModal } from '@/components/crm/RemarketingModal';

function matchesQuickFilter(
  c: Contact,
  quickFilter: FunnelQuickFilter
): boolean {
  if (quickFilter === 'ALL') return true;
  const s = c.crmSummary;
  const sub = s?.subscription;

  const effectiveStatus = sub
    ? getEffectiveSubscriptionStatus(sub.status, sub.expiresAt)
    : null;

  if (quickFilter === 'SIGNED_UP') return effectiveStatus === 'active';
  if (quickFilter === 'TRIAL_ACTIVE') {
    return Boolean(
      sub &&
      effectiveStatus === 'trial' &&
      new Date(sub.expiresAt).getTime() > Date.now()
    );
  }
  if (quickFilter === 'TRIAL_EXPIRED') {
    return Boolean(
      sub &&
      effectiveStatus !== 'active' &&
      (effectiveStatus === 'expired' ||
        new Date(sub.expiresAt).getTime() <= Date.now())
    );
  }
  if (quickFilter === 'REPLIED') return s?.campaignStatus === 'REPLIED';
  if (quickFilter === 'MESSAGE_SENT') {
    return (
      s?.campaignStatus === 'SENT' ||
      s?.campaignStatus === 'DELIVERED' ||
      s?.campaignStatus === 'READ'
    );
  }
  return true;
}

export default function CrmPage() {
  const router = useRouter();
  const crm = useCrmData();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTagFilter, setSelectedTagFilter] = useState('');
  const [quickFilter, setQuickFilter] = useState<FunnelQuickFilter>('ALL');
  const [showConfig, setShowConfig] = useState(false);
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);
  const [newLeadStageId, setNewLeadStageId] = useState<string | null>(null);
  const [showRemarketingModal, setShowRemarketingModal] = useState(false);
  const [remarketingStageId, setRemarketingStageId] = useState<string | null>(
    null
  );
  const [selectedLead, setSelectedLead] = useState<Contact | null>(null);
  const [selectedLeadStageId, setSelectedLeadStageId] = useState<string | null>(
    null
  );
  const [scrollTarget, setScrollTarget] = useState<KanbanScrollTarget | null>(
    null
  );

  const handleQuickFilterChange = (nextFilter: FunnelQuickFilter) => {
    setQuickFilter(nextFilter);
    const targetStageId = findTargetStageIdForQuickFilter(
      nextFilter,
      crm.stages,
      (c) => matchesQuickFilter(c, nextFilter)
    );
    if (nextFilter === 'ALL' || targetStageId) {
      setScrollTarget((prev) => ({
        stageId: nextFilter === 'ALL' ? null : targetStageId,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
    }
  };

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const st of crm.stages) {
      for (const c of st.contacts) {
        for (const t of c.tags) set.add(t);
      }
    }
    for (const c of crm.unassigned) {
      for (const t of c.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [crm.stages, crm.unassigned]);

  const filterContact = (c: Contact) => {
    if (!matchesQuickFilter(c, quickFilter)) return false;
    if (selectedTagFilter && !c.tags.includes(selectedTagFilter)) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      c.tags.some((t) => t.toLowerCase().includes(q)) ||
      (c.notes || '').toLowerCase().includes(q) ||
      (c.crmSummary?.subscription?.username || '').toLowerCase().includes(q)
    );
  };

  const handleOpenChat = (phone: string) => {
    router.push(`/chat?phone=${phone.replace(/\D/g, '')}`);
  };

  if (crm.loading) {
    return (
      <AppLayout title="CRM Pipeline & Kanban">
        <div
          className="card-glass"
          style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af' }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              border: '3px solid rgba(59, 130, 246,0.1)',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          <span>Carregando Pipeline de Vendas...</span>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="CRM Pipeline & Kanban">
      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideInRight { from { transform: translateX(100%); } to { transform: translateX(0); } }
        .kanban-card { transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease; }
        .kanban-card:hover { transform: translateY(-2px); box-shadow: 0 8px 16px rgba(0,0,0,0.3) !important; border-color: rgba(255,255,255,0.12) !important; }
        .kanban-col { transition: background-color 0.2s ease, border-color 0.2s ease; }
        .custom-scrollbar::-webkit-scrollbar { width: 5px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: rgba(255,255,255,0.02); }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.2); }
        .kanban-top-scrollbar { scrollbar-width: thin; scrollbar-color: rgba(148, 163, 184, 0.45) var(--bg-tertiary); }
        .kanban-top-scrollbar::-webkit-scrollbar { height: 10px; }
        .kanban-top-scrollbar::-webkit-scrollbar-track { background: var(--bg-tertiary); border-radius: 999px; }
        .kanban-top-scrollbar::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.45); border-radius: 999px; }
        .kanban-top-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(148, 163, 184, 0.7); }
        .kanban-board-scroll { scrollbar-width: none; -ms-overflow-style: none; }
        .kanban-board-scroll::-webkit-scrollbar { display: none; }
      `}</style>

      <CrmKpiHeader
        metrics={crm.metrics}
        stages={crm.stages}
        unassigned={crm.unassigned}
      />

      <CrmToolbar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        selectedTagFilter={selectedTagFilter}
        onTagFilterChange={setSelectedTagFilter}
        quickFilter={quickFilter}
        onQuickFilterChange={handleQuickFilterChange}
        allTags={allTags}
        isSyncing={crm.isSyncing}
        onSyncPipeline={() => crm.syncPipeline({ mode: 'advance' })}
        onOpenRemarketing={() => {
          setRemarketingStageId(null);
          setShowRemarketingModal(true);
        }}
        onNewLead={() => {
          setNewLeadStageId(crm.stages[0]?.id || null);
          setShowNewLeadModal(true);
        }}
        onToggleConfig={() => setShowConfig(!showConfig)}
      />

      {crm.syncMessage && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.6rem 1rem',
            marginBottom: '1rem',
            borderRadius: '10px',
            background: 'rgba(59, 130, 246, 0.12)',
            border: '1px solid rgba(59, 130, 246, 0.28)',
            color: '#93c5fd',
            fontSize: '0.82rem',
          }}
        >
          <span>{crm.syncMessage}</span>
          <button
            type="button"
            onClick={crm.clearSyncMessage}
            style={{
              background: 'none',
              border: 'none',
              color: '#93c5fd',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {showConfig && (
        <StageConfigPanel
          stages={crm.stages}
          isSyncing={crm.isSyncing}
          onAddStage={crm.addStage}
          onDeleteStage={crm.deleteStage}
          onApplyStandardFunnel={() =>
            crm.syncPipeline({ mode: 'full', forceUpgrade: true })
          }
          onClose={() => setShowConfig(false)}
        />
      )}

      <KanbanBoard
        stages={crm.stages}
        unassigned={crm.unassigned}
        dragOverStageId={crm.dragOverStageId}
        isSyncing={crm.isSyncing}
        scrollTarget={scrollTarget}
        filterContact={filterContact}
        onDragStart={crm.handleDragStart}
        onDragEnd={crm.handleDragEnd}
        onDragOver={crm.handleDragOver}
        onDragLeave={crm.handleDragLeave}
        onDrop={crm.handleDrop}
        onSelectLead={(contact, stageId) => {
          setSelectedLead(contact);
          setSelectedLeadStageId(stageId);
        }}
        onOpenChat={handleOpenChat}
        onQuickAddInStage={(stageId) => {
          setNewLeadStageId(stageId);
          setShowNewLeadModal(true);
        }}
        onQuickAdvance={(contactId, nextStageId) =>
          crm.moveLeadToStage(contactId, nextStageId)
        }
        onAutoClassify={() => crm.syncPipeline({ mode: 'unassigned' })}
        onRemarketingStage={(stageId) => {
          setRemarketingStageId(stageId);
          setShowRemarketingModal(true);
        }}
      />

      {selectedLead && (
        <LeadDetailDrawer
          key={`${selectedLead.id}-${selectedLeadStageId || ''}`}
          lead={selectedLead}
          initialStageId={selectedLeadStageId}
          stages={crm.stages}
          onClose={() => {
            setSelectedLead(null);
            setSelectedLeadStageId(null);
          }}
          onSave={crm.saveLeadDetails}
          onOpenChat={handleOpenChat}
        />
      )}

      {showNewLeadModal && (
        <NewLeadModal
          key={newLeadStageId || 'none'}
          stages={crm.stages}
          initialStageId={newLeadStageId}
          onClose={() => setShowNewLeadModal(false)}
          onCreate={crm.quickAddLead}
        />
      )}

      <RemarketingModal
        isOpen={showRemarketingModal}
        stages={crm.stages}
        initialStageId={remarketingStageId}
        onClose={() => {
          setShowRemarketingModal(false);
          setRemarketingStageId(null);
        }}
        onCampaignLaunched={crm.refreshCrm}
      />
    </AppLayout>
  );
}
