'use client';

import React from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { CampaignLeadsPanel } from '@/components/subscriptions/CampaignLeadsPanel';
import { SubscriptionActionModals } from '@/components/subscriptions/SubscriptionActionModals';
import { SubscriptionFormModal } from '@/components/subscriptions/SubscriptionFormModal';
import { SubscriptionsHeaderAndFilters } from '@/components/subscriptions/SubscriptionsHeaderAndFilters';
import { SubscriptionsStatsBar } from '@/components/subscriptions/SubscriptionsStatsBar';
import { SubscriptionsTable } from '@/components/subscriptions/SubscriptionsTable';
import { useSubscriptionsPage } from '@/components/subscriptions/useSubscriptionsPage';

export default function SubscriptionsPage() {
  const s = useSubscriptionsPage();

  return (
    <AppLayout title="Assinaturas">
      <SubscriptionsHeaderAndFilters
        stats={s.stats}
        notice={s.notice}
        onDismissNotice={() => s.setNotice(null)}
        activeTab={s.activeTab}
        onTabChange={s.setActiveTab}
        search={s.search}
        onSearchChange={s.setSearch}
        panelFilter={s.panelFilter}
        onPanelFilterChange={s.setPanelFilter}
        screensFilter={s.screensFilter}
        onScreensFilterChange={s.setScreensFilter}
        sortBy={s.sortBy}
        onSortByChange={s.setSortBy}
        loading={s.loading}
        onRefresh={s.fetchSubscriptions}
        onExportCsv={s.handleExportCsv}
        onOpenCreate={s.openCreate}
      />

      <SubscriptionsStatsBar
        stats={s.stats}
        activeTab={s.activeTab}
        onSelectTab={s.setActiveTab}
      />

      {s.activeTab === 'disparos' ? (
        <CampaignLeadsPanel
          loading={s.loading}
          leads={s.filteredLeads}
          convertedSubscriptions={s.filtered}
          instances={s.instances}
          onMarkLeadSignedUp={s.openMarkLeadSignedUp}
          onConfirmPayment={s.openConfirmPayment}
          onSendNotice={s.handleSendNotice}
          sendingNoticeId={s.sendingNoticeId}
          onChangeInstance={s.handleChangePreferredInstance}
          updatingInstanceId={s.updatingInstanceId}
          onEdit={s.openEdit}
          onRequestDelete={s.setConfirmDelete}
          onCreate={s.openCreate}
        />
      ) : (
        <SubscriptionsTable
          loading={s.loading}
          subscriptions={s.filtered}
          instances={s.instances}
          onCreate={s.openCreate}
          onConfirmPayment={s.openConfirmPayment}
          onSendNotice={s.handleSendNotice}
          sendingNoticeId={s.sendingNoticeId}
          onChangeInstance={s.handleChangePreferredInstance}
          updatingInstanceId={s.updatingInstanceId}
          onEdit={s.openEdit}
          onRequestDelete={s.setConfirmDelete}
        />
      )}

      <SubscriptionFormModal
        isOpen={s.isModalOpen}
        editing={s.editing}
        form={s.form}
        instances={s.instances}
        onPatchForm={s.patchForm}
        errorMsg={s.errorMsg}
        isSubmitting={s.isSubmitting}
        onClose={() => s.setIsModalOpen(false)}
        onSubmit={s.handleSubmit}
      />

      <SubscriptionActionModals
        confirmDelete={s.confirmDelete}
        onCloseDelete={() => s.setConfirmDelete(null)}
        onConfirmDelete={s.handleDelete}
        paymentDraft={s.paymentDraft}
        instances={s.instances}
        onPatchPaymentDraft={s.patchPaymentDraft}
        isConfirming={s.isConfirming}
        onClosePayment={() => s.setPaymentDraft(null)}
        onConfirmPayment={s.handleConfirmPayment}
      />
    </AppLayout>
  );
}
