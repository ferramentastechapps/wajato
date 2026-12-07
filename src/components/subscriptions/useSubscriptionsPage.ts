'use client';

import { useEffect, useState } from 'react';
import type { SubscriptionNotice } from '@/components/subscriptions/SubscriptionsHeaderAndFilters';
import {
  EMPTY_SUBSCRIPTION_FORM,
  Subscription,
  SubscriptionFormState,
  formatDateBR,
  toDatetimeLocal,
} from '@/components/subscriptions/subscriptions-types';
import { logger } from '@/lib/logger';

function buildSubscriptionPayload(form: SubscriptionFormState) {
  return {
    phone: form.phone,
    panel: form.panel,
    username: form.username,
    planName: form.planName || null,
    connections: form.connections ? Number(form.connections) : null,
    expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
    payUrl: form.payUrl || null,
    status: form.status,
  };
}

function buildPaymentNotice(
  result: string,
  username: string,
  expiresAt: string
): SubscriptionNotice {
  if (result === 'sent') {
    return {
      kind: 'success',
      text: `Confirmação enviada para ${username}. Novo vencimento: ${formatDateBR(expiresAt)}.`,
    };
  }
  if (result === 'updated') {
    return {
      kind: 'warn',
      text: `Assinatura renovada, mas a mensagem não foi enviada (${username}). Novo vencimento: ${formatDateBR(expiresAt)}.`,
    };
  }
  if (result === 'not_found') {
    return { kind: 'error', text: 'Assinatura não encontrada.' };
  }
  return {
    kind: 'warn',
    text: `Pagamento de ${username} já estava registrado — nada foi alterado.`,
  };
}

function usePaymentConfirmation(
  onConfirmed: () => void,
  setNotice: (notice: SubscriptionNotice | null) => void
) {
  const [confirmPayment, setConfirmPayment] = useState<Subscription | null>(
    null
  );
  const [paymentMonths, setPaymentMonths] = useState(1);
  const [paymentConnections, setPaymentConnections] = useState(1);
  const [isConfirming, setIsConfirming] = useState(false);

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
      setNotice(
        buildPaymentNotice(data.result, confirmPayment.username, data.expiresAt)
      );
      setConfirmPayment(null);
      onConfirmed();
    } catch (err: unknown) {
      setNotice({
        kind: 'error',
        text:
          err instanceof Error ? err.message : 'Erro ao confirmar pagamento',
      });
      setConfirmPayment(null);
    } finally {
      setIsConfirming(false);
    }
  };

  return {
    confirmPayment,
    setConfirmPayment,
    paymentMonths,
    setPaymentMonths,
    paymentConnections,
    setPaymentConnections,
    isConfirming,
    openConfirmPayment,
    handleConfirmPayment,
  };
}

function filterAndCountSubscriptions(
  subscriptions: Subscription[],
  statusFilter: string,
  search: string
) {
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

  const expiringSoon = subscriptions.filter((s) => {
    if (s.status !== 'active') return false;
    const diff = new Date(s.expiresAt).getTime() - Date.now();
    return diff > 0 && diff <= 3 * 24 * 60 * 60 * 1000;
  }).length;

  return { filtered, expiringSoon };
}

export function useSubscriptionsPage() {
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
      logger.error('Erro ao buscar assinaturas', {
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const payment = usePaymentConfirmation(fetchSubscriptions, setNotice);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(
        editing ? `/api/subscriptions/${editing.id}` : '/api/subscriptions',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildSubscriptionPayload(form)),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao salvar assinatura');
      setIsModalOpen(false);
      fetchSubscriptions();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar assinatura'
      );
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
      logger.error('Erro ao excluir assinatura', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const { filtered, expiringSoon } = filterAndCountSubscriptions(
    subscriptions,
    statusFilter,
    search
  );

  return {
    loading,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    isModalOpen,
    setIsModalOpen,
    editing,
    form,
    patchForm: (patch: Partial<SubscriptionFormState>) =>
      setForm((prev) => ({ ...prev, ...patch })),
    isSubmitting,
    errorMsg,
    confirmDelete,
    setConfirmDelete,
    notice,
    setNotice,
    filtered,
    expiringSoon,
    openCreate,
    openEdit,
    handleSubmit,
    handleDelete,
    ...payment,
  };
}
