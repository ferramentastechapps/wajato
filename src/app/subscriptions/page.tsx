'use client';

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import {
  EMPTY_SUBSCRIPTION_FORM,
  Subscription,
  SubscriptionFormState,
  formatDateBR,
  toDatetimeLocal,
} from '@/components/subscriptions/subscriptions-types';
import {
  SubscriptionNotice,
  SubscriptionsHeaderAndFilters,
} from '@/components/subscriptions/SubscriptionsHeaderAndFilters';
import { SubscriptionsTable } from '@/components/subscriptions/SubscriptionsTable';
import { SubscriptionFormModal } from '@/components/subscriptions/SubscriptionFormModal';
import { SubscriptionActionModals } from '@/components/subscriptions/SubscriptionActionModals';

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [form, setForm] = useState<SubscriptionFormState>(
    EMPTY_SUBSCRIPTION_FORM
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Subscription | null>(null);
  const [confirmPayment, setConfirmPayment] = useState<Subscription | null>(
    null
  );
  const [paymentMonths, setPaymentMonths] = useState(1);
  const [paymentConnections, setPaymentConnections] = useState(1);
  const [isConfirming, setIsConfirming] = useState(false);
  const [notice, setNotice] = useState<SubscriptionNotice | null>(null);

  const fetchSubscriptions = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/subscriptions');
      if (res.ok) {
        const data = await res.json();
        setSubscriptions(data.subscriptions || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const filtered = subscriptions.filter((s) => {
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.phone.includes(q) ||
      s.username.toLowerCase().includes(q) ||
      (s.planName || '').toLowerCase().includes(q) ||
      (s.contact?.name || '').toLowerCase().includes(q)
    );
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_SUBSCRIPTION_FORM);
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const openEdit = (sub: Subscription) => {
    setEditing(sub);
    setForm({
      phone: sub.phone,
      panel: sub.panel,
      username: sub.username,
      planName: sub.planName || '',
      connections: sub.connections != null ? String(sub.connections) : '',
      expiresAt: toDatetimeLocal(sub.expiresAt),
      payUrl: sub.payUrl || '',
      status: sub.status,
    });
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const patchForm = (patch: Partial<SubscriptionFormState>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const payload = {
        phone: form.phone,
        panel: form.panel,
        username: form.username,
        planName: form.planName || null,
        connections: form.connections ? Number(form.connections) : null,
        expiresAt: form.expiresAt
          ? new Date(form.expiresAt).toISOString()
          : null,
        payUrl: form.payUrl || null,
        status: form.status,
      };
      const res = await fetch(
        editing ? `/api/subscriptions/${editing.id}` : '/api/subscriptions',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao salvar assinatura');
      setIsModalOpen(false);
      fetchSubscriptions();
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao salvar assinatura');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      const res = await fetch(`/api/subscriptions/${confirmDelete.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Erro ao excluir assinatura');
      setConfirmDelete(null);
      fetchSubscriptions();
    } catch (err) {
      console.error(err);
    }
  };

  const openConfirmPayment = (sub: Subscription) => {
    setConfirmPayment(sub);
    setPaymentMonths(1);
    setPaymentConnections(
      sub.connections && [1, 2, 3].includes(sub.connections)
        ? sub.connections
        : 1
    );
    setNotice(null);
  };

  const handleConfirmPayment = async () => {
    if (!confirmPayment) return;
    setIsConfirming(true);
    try {
      const res = await fetch(
        `/api/subscriptions/${confirmPayment.id}/confirm-payment`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            months: paymentMonths,
            connections: paymentConnections,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok && data.result !== 'not_found') {
        throw new Error(data.message || 'Erro ao confirmar pagamento');
      }
      const username = confirmPayment.username;
      if (data.result === 'sent') {
        setNotice({
          kind: 'success',
          text: `Confirmação enviada para ${username}. Novo vencimento: ${formatDateBR(data.expiresAt)}.`,
        });
      } else if (data.result === 'updated') {
        setNotice({
          kind: 'warn',
          text: `Assinatura renovada, mas a mensagem não foi enviada (${username}). Novo vencimento: ${formatDateBR(data.expiresAt)}.`,
        });
      } else if (data.result === 'not_found') {
        setNotice({ kind: 'error', text: 'Assinatura não encontrada.' });
      } else {
        setNotice({
          kind: 'warn',
          text: `Pagamento de ${username} já estava registrado — nada foi alterado.`,
        });
      }
      setConfirmPayment(null);
      fetchSubscriptions();
    } catch (err: any) {
      setNotice({
        kind: 'error',
        text: err.message || 'Erro ao confirmar pagamento',
      });
      setConfirmPayment(null);
    } finally {
      setIsConfirming(false);
    }
  };

  const expiringSoon = subscriptions.filter((s) => {
    if (s.status !== 'active') return false;
    const diff = new Date(s.expiresAt).getTime() - Date.now();
    return diff > 0 && diff <= 3 * 24 * 60 * 60 * 1000;
  }).length;

  return (
    <AppLayout title="Assinaturas">
      <SubscriptionsHeaderAndFilters
        expiringSoon={expiringSoon}
        notice={notice}
        onDismissNotice={() => setNotice(null)}
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        onOpenCreate={openCreate}
      />

      <SubscriptionsTable
        loading={loading}
        subscriptions={filtered}
        onCreate={openCreate}
        onConfirmPayment={openConfirmPayment}
        onEdit={openEdit}
        onRequestDelete={setConfirmDelete}
      />

      <SubscriptionFormModal
        isOpen={isModalOpen}
        editing={editing}
        form={form}
        onPatchForm={patchForm}
        errorMsg={errorMsg}
        isSubmitting={isSubmitting}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSubmit}
      />

      <SubscriptionActionModals
        confirmDelete={confirmDelete}
        onCloseDelete={() => setConfirmDelete(null)}
        onConfirmDelete={handleDelete}
        confirmPayment={confirmPayment}
        paymentMonths={paymentMonths}
        onPaymentMonthsChange={setPaymentMonths}
        paymentConnections={paymentConnections}
        onPaymentConnectionsChange={setPaymentConnections}
        isConfirming={isConfirming}
        onClosePayment={() => setConfirmPayment(null)}
        onConfirmPayment={handleConfirmPayment}
      />
    </AppLayout>
  );
}
