'use client';

import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { CampaignsList } from '@/components/campaigns/CampaignsList';
import { CampaignCreateModal } from '@/components/campaigns/CampaignCreateModal';
import { CampaignFilterBar } from '@/components/campaigns/CampaignFilterBar';
import {
  countCampaignsByType,
  filterCampaigns,
  type CampaignStatusFilter,
} from '@/components/campaigns/campaign-filters';
import { useCampaignsPage } from '@/components/campaigns/useCampaignsPage';

export default function CampaignsPage() {
  const s = useCampaignsPage();
  const [statusFilter, setStatusFilter] = useState<CampaignStatusFilter>('ALL');
  const [search, setSearch] = useState('');

  const statusCounts = useMemo(
    () => countCampaignsByType(s.campaigns),
    [s.campaigns]
  );
  const filteredCampaigns = useMemo(
    () => filterCampaigns(s.campaigns, statusFilter, search),
    [s.campaigns, statusFilter, search]
  );
  const hasActiveFilter = statusFilter !== 'ALL' || search.trim().length > 0;

  return (
    <AppLayout title="Campanhas">
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          marginBottom: '1.25rem',
        }}
      >
        <button onClick={s.handleOpenModal} className="btn btn-primary">
          <Plus size={16} /> Nova Campanha
        </button>
      </div>

      {!s.loading && s.campaigns.length > 0 && (
        <CampaignFilterBar
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          search={search}
          onSearchChange={setSearch}
          counts={statusCounts}
          filteredCount={filteredCampaigns.length}
          totalCount={s.campaigns.length}
        />
      )}

      <CampaignsList
        loading={s.loading}
        campaigns={filteredCampaigns}
        hasActiveFilter={hasActiveFilter}
        onClearFilter={() => {
          setStatusFilter('ALL');
          setSearch('');
        }}
        onOpenCreateModal={s.handleOpenModal}
        onAction={s.handleAction}
        onDelete={s.handleDelete}
      />

      <CampaignCreateModal
        isOpen={s.showAddCampaign}
        onClose={() => s.setShowAddCampaign(false)}
        onSubmit={s.handleCreate}
        isSubmitting={s.isSubmitting}
        errorMsg={s.errorMsg}
        name={s.name}
        onNameChange={s.setName}
        companyId={s.companyId}
        onCompanyIdChange={s.setCompanyId}
        companies={s.companies}
        targetType={s.targetType}
        onTargetTypeChange={(t) => {
          s.setTargetType(t);
          if (t === 'GROUP') {
            s.setGroupId(s.groups[0]?.id || '');
            s.setSegmentId('');
          } else {
            s.setSegmentId(s.segments[0]?.id || '');
            s.setGroupId('');
          }
        }}
        groupId={s.groupId}
        onGroupIdChange={s.setGroupId}
        groups={s.groups}
        segmentId={s.segmentId}
        onSegmentIdChange={s.setSegmentId}
        segments={s.segments}
        templateId={s.templateId}
        onTemplateIdChange={s.setTemplateId}
        templates={s.templates}
        followUpEnabled={s.followUpEnabled}
        onFollowUpEnabledChange={s.setFollowUpEnabled}
        followUpTemplateId={s.followUpTemplateId}
        onFollowUpTemplateIdChange={s.setFollowUpTemplateId}
        followUpDelayHours={s.followUpDelayHours}
        onFollowUpDelayHoursChange={s.setFollowUpDelayHours}
        instanceMode={s.instanceMode}
        onInstanceModeChange={s.setInstanceMode}
        instances={s.instances}
        selectedInstances={s.selectedInstances}
        onToggleInstance={(instName) =>
          s.setSelectedInstances((prev) =>
            prev.includes(instName)
              ? prev.filter((x) => x !== instName)
              : [...prev, instName]
          )
        }
        delayMin={s.delayMin}
        onDelayMinChange={s.setDelayMin}
        delayMax={s.delayMax}
        onDelayMaxChange={s.setDelayMax}
        delayPreset={s.delayPreset}
        onDelayPresetChange={s.handlePresetChange}
        onDelayPresetCustom={() => s.setDelayPreset('custom')}
        risk={s.risk}
        riskColor={s.riskColor}
        riskLabel={s.riskLabel}
        batchSize={s.batchSize}
        batchPresetIdx={s.batchPresetIdx}
        onBatchPresetChange={s.handleBatchPreset}
        hourPreset={s.hourPreset}
        onHourPresetSelect={(id, start, end) => {
          s.setHourPreset(id);
          s.setStartHour(start);
          s.setEndHour(end);
        }}
        startHour={s.startHour}
        onStartHourChange={(v) => {
          s.setStartHour(v);
          if (v >= s.endHour) s.setEndHour(Math.min(23, v + 1));
          s.setHourPreset('custom');
        }}
        endHour={s.endHour}
        onEndHourChange={(v) => {
          s.setEndHour(v);
          if (v <= s.startHour) s.setStartHour(Math.max(0, v - 1));
          s.setHourPreset('custom');
        }}
        allowedDays={s.allowedDays}
        onAllowedDaysChange={s.setAllowedDays}
        weekendHours={s.weekendHours}
        onWeekendHoursChange={s.setWeekendHours}
        isScheduled={s.isScheduled}
        onIsScheduledChange={(checked) => {
          s.setIsScheduled(checked);
          if (checked && !s.scheduledAt) {
            const d = new Date();
            d.setDate(d.getDate() + 1);
            s.setScheduledAt(d.toISOString().slice(0, 16));
          }
        }}
        scheduledAt={s.scheduledAt}
        onScheduledAtChange={s.setScheduledAt}
        selectedTemplate={s.selectedTemplate}
        previewText={s.previewText}
        onRegeneratePreview={s.regeneratePreview}
        contactsCount={s.contactsCount}
        est={s.est}
      />

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        @keyframes wa-fadeUp {
          from {
            transform: translateY(6px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        input[type='range'] {
          height: 4px;
          border-radius: 99px;
          cursor: pointer;
        }
      `}</style>
    </AppLayout>
  );
}
