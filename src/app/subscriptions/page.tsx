'use client';

import React from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { SubscriptionActionModals } from '@/components/subscriptions/SubscriptionActionModals';
import { SubscriptionFormModal } from '@/components/subscriptions/SubscriptionFormModal';
import { SubscriptionsHeaderAndFilters } from '@/components/subscriptions/SubscriptionsHeaderAndFilters';
import { SubscriptionsTable } from '@/components/subscriptions/SubscriptionsTable';
import { useSubscriptionsPage } from '@/components/subscriptions/useSubscriptionsPage';

export default function SubscriptionsPage() {
  const s = useSubscriptionsPage();

  return (
    <AppLayout title="Assinaturas">
      <SubscriptionsHeaderAndFilters
        expiringSoon={s.expiringSoon}
        notice={s.notice}
        onDismissNotice={() => s.setNotice(null)}
        search={s.search}
        onSearchChange={s.setSearch}
        statusFilter={s.statusFilter}
        onStatusFilterChange={s.setStatusFilter}
        onOpenCreate={s.openCreate}
      />
      <SubscriptionsTable
        loading={s.loading}
        subscriptions={s.filtered}
        onCreate={s.openCreate}
        onConfirmPayment={s.openConfirmPayment}
        onEdit={s.openEdit}
        onRequestDelete={s.setConfirmDelete}
      />
      <SubscriptionFormModal
        isOpen={s.isModalOpen}
        editing={s.editing}
        form={s.form}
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
        confirmPayment={s.confirmPayment}
        paymentMonths={s.paymentMonths}
        onPaymentMonthsChange={s.setPaymentMonths}
        paymentConnections={s.paymentConnections}
        onPaymentConnectionsChange={s.setPaymentConnections}
        isConfirming={s.isConfirming}
        onClosePayment={() => s.setConfirmPayment(null)}
        onConfirmPayment={s.handleConfirmPayment}
      />
    </AppLayout>
  );
}
