'use client';

import { useEffect, useState } from 'react';
import type { SubscriptionNotice } from '@/components/subscriptions/SubscriptionsHeaderAndFilters';
import type { PaymentConfirmationDraft } from '@/components/subscriptions/SubscriptionActionModals';
import {
  buildSubscriptionPayload,
  computeSubscriptionStats,
  exportSubscriptionsToCsv,
  filterAndSortSubscriptions,
  filterCampaignLeads,
} from '@/components/subscriptions/subscriptions-helpers';
import {
  type CampaignLead,
  type Subscription,
  type SubscriptionFormState,
  type SubscriptionInstanceOption,
  type SubscriptionSort,
  type SubscriptionTab,
  buildPlanLabel,
  computeExpiresAtFromPreset,
  createDefaultManualForm,
  formatDateBR,
  isPhoneLikeName,
  toDatetimeLocal,
} from '@/components/subscriptions/subscriptions-types';
import { logger } from '@/lib/logger';

function buildPaymentNotice(
  result: string,
  username: string,
  expiresAt: string
): SubscriptionNotice {
  if (result === 'sent') {
    return {
      kind: 'success',
      text: `Assinatura confirmada e mensagem enviada para ${username}. Vencimento: ${formatDateBR(expiresAt)}.`,
    };
  }
  if (result === 'updated') {
    return {
      kind: 'success',
      text: `Assinatura de ${username} ativada/renovada! Vencimento: ${formatDateBR(expiresAt)}.`,
    };
  }
  if (result === 'not_found') {
    return { kind: 'error', text: 'Assinatura não encontrada.' };
  }
  return {
    kind: 'warn',
    text: `Pagamento de ${username} já estava aplicado — nada foi alterado.`,
  };
}

function usePaymentConfirmation(
  onConfirmed: () => void,
  setNotice: (notice: SubscriptionNotice | null) => void
) {
  const [paymentDraft, setPaymentDraft] =
    useState<PaymentConfirmationDraft | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const openConfirmPayment = (sub: Subscription) => {
    const cleanName = isPhoneLikeName(sub.contact?.name)
      ? ''
      : sub.contact?.name || '';
    setPaymentDraft({
      sub,
      months: 1,
      connections:
        sub.connections && sub.connections >= 1 && sub.connections <= 4
          ? sub.connections
          : 1,
      name: cleanName,
      username: sub.username,
      panel: sub.panel,
      sendConfirmation: true,
      preferredInstanceName: sub.contact?.preferredInstanceName || '',
    });
    setNotice(null);
  };

  const patchPaymentDraft = (patch: Partial<PaymentConfirmationDraft>) => {
    setPaymentDraft((prev) => (prev ? { ...prev, ...patch } : null));
  };

  const handleConfirmPayment = async () => {
    if (!paymentDraft) return;
    setIsConfirming(true);
    try {
      const res = await fetch(
        `/api/subscriptions/${paymentDraft.sub.id}/confirm-payment`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            months: paymentDraft.months,
            connections: paymentDraft.connections,
            name: paymentDraft.name.trim() || undefined,
            username: paymentDraft.username.trim(),
            panel: paymentDraft.panel,
            sendConfirmation: paymentDraft.sendConfirmation,
            preferredInstanceName: paymentDraft.preferredInstanceName || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok && data.result !== 'not_found') {
        throw new Error(data.message || 'Erro ao confirmar pagamento');
      }
      setNotice(
        buildPaymentNotice(
          data.result,
          paymentDraft.username.trim() || paymentDraft.sub.username,
          data.expiresAt
        )
      );
      setPaymentDraft(null);
      onConfirmed();
    } catch (err: unknown) {
      setNotice({
        kind: 'error',
        text:
          err instanceof Error ? err.message : 'Erro ao confirmar pagamento',
      });
      setPaymentDraft(null);
    } finally {
      setIsConfirming(false);
    }
  };

  return {
    paymentDraft,
    setPaymentDraft,
    patchPaymentDraft,
    isConfirming,
    openConfirmPayment,
    handleConfirmPayment,
  };
}

function useSubscriptionActions(params: {
  fetchSubscriptions: () => Promise<void>;
  setNotice: (n: SubscriptionNotice | null) => void;
  subscriptions: Subscription[];
  openConfirmPayment: (sub: Subscription) => void;
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [form, setForm] = useState<SubscriptionFormState>(
    createDefaultManualForm
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Subscription | null>(null);
  const [sendingNoticeId, setSendingNoticeId] = useState<string | null>(null);
  const [updatingInstanceId, setUpdatingInstanceId] = useState<string | null>(
    null
  );

  const openCreate = () => {
    setEditing(null);
    setForm(createDefaultManualForm());
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const openEdit = (sub: Subscription) => {
    setEditing(sub);
    setForm({
      name: isPhoneLikeName(sub.contact?.name) ? '' : sub.contact?.name || '',
      phone: sub.phone,
      panel: sub.panel,
      username: sub.username,
      durationPreset: 'custom',
      planName: sub.planName || '',
      connections: sub.connections != null ? String(sub.connections) : '1',
      expiresAt: toDatetimeLocal(sub.expiresAt),
      payUrl: sub.payUrl || '',
      status: sub.status,
      preferredInstanceName: sub.contact?.preferredInstanceName || '',
      campaignHint: sub.campaignOrigin?.campaignName,
    });
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const openMarkLeadSignedUp = (lead: CampaignLead) => {
    const existingSub = lead.latestSubscription
      ? params.subscriptions.find((s) => s.id === lead.latestSubscription?.id)
      : undefined;
    if (existingSub) {
      params.openConfirmPayment(existingSub);
      return;
    }
    setEditing(null);
    setForm({
      name: isPhoneLikeName(lead.name) ? '' : lead.name || '',
      phone: lead.phone,
      panel: 'painel_plus',
      username: '',
      durationPreset: '1m',
      planName: buildPlanLabel('1m', '1'),
      connections: '1',
      expiresAt: computeExpiresAtFromPreset('1m'),
      payUrl: '',
      status: 'active',
      preferredInstanceName: '',
      campaignHint: lead.campaignName,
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
      params.setNotice({
        kind: 'success',
        text: editing
          ? 'Assinatura atualizada com sucesso.'
          : 'Assinatura cadastrada com sucesso.',
      });
      params.fetchSubscriptions();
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
      params.setNotice({ kind: 'success', text: 'Assinatura excluída.' });
      params.fetchSubscriptions();
    } catch (err) {
      logger.error('Erro ao excluir assinatura', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleSendNotice = async (sub: Subscription) => {
    setSendingNoticeId(sub.id);
    try {
      const res = await fetch(`/api/subscriptions/${sub.id}/send-notice`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao enviar aviso');

      if (data.result === 'sent') {
        params.setNotice({
          kind: 'success',
          text: `Aviso enviado no WhatsApp para ${sub.username} via ${data.instanceName}.`,
        });
        params.fetchSubscriptions();
      } else if (data.result === 'opt_out') {
        params.setNotice({
          kind: 'warn',
          text: `Contato ${sub.username} está em opt-out — aviso não enviado.`,
        });
      } else {
        params.setNotice({
          kind: 'warn',
          text: 'Nenhuma instância WhatsApp conectada para enviar o aviso.',
        });
      }
    } catch (err: unknown) {
      params.setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao enviar aviso',
      });
    } finally {
      setSendingNoticeId(null);
    }
  };

  const handleChangePreferredInstance = async (
    sub: Subscription,
    nextInstanceName: string
  ) => {
    setUpdatingInstanceId(sub.id);
    try {
      const res = await fetch(`/api/subscriptions/${sub.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preferredInstanceName: nextInstanceName || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Erro ao alterar chip de notificações');
      }
      params.setNotice({
        kind: 'success',
        text: nextInstanceName
          ? `Notificações de ${sub.username} agora saem pelo chip "${nextInstanceName}".`
          : `Chip de notificações de ${sub.username} definido para Automático.`,
      });
      await params.fetchSubscriptions();
    } catch (err: unknown) {
      params.setNotice({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Erro ao alterar chip de notificações',
      });
    } finally {
      setUpdatingInstanceId(null);
    }
  };

  return {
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
    sendingNoticeId,
    updatingInstanceId,
    openCreate,
    openEdit,
    openMarkLeadSignedUp,
    handleSubmit,
    handleDelete,
    handleSendNotice,
    handleChangePreferredInstance,
  };
}

export function useSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [campaignLeads, setCampaignLeads] = useState<CampaignLead[]>([]);
  const [instances, setInstances] = useState<SubscriptionInstanceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<SubscriptionTab>('all');
  const [search, setSearch] = useState('');
  const [panelFilter, setPanelFilter] = useState('all');
  const [screensFilter, setScreensFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SubscriptionSort>('expiry_asc');
  const [notice, setNotice] = useState<SubscriptionNotice | null>(null);

  const fetchSubscriptions = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/subscriptions');
      if (res.ok) {
        const data = await res.json();
        setSubscriptions(data.subscriptions || []);
        setCampaignLeads(data.campaignLeads || []);
        setInstances(data.instances || []);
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
  const actions = useSubscriptionActions({
    fetchSubscriptions,
    setNotice,
    subscriptions,
    openConfirmPayment: payment.openConfirmPayment,
  });

  const stats = computeSubscriptionStats(subscriptions, campaignLeads);
  const filtered = filterAndSortSubscriptions({
    subscriptions,
    activeTab,
    search,
    panelFilter,
    screensFilter,
    sortBy,
  });
  const filteredLeads = filterCampaignLeads(campaignLeads, search);

  return {
    loading,
    stats,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    panelFilter,
    setPanelFilter,
    screensFilter,
    setScreensFilter,
    sortBy,
    setSortBy,
    notice,
    setNotice,
    filtered,
    filteredLeads,
    instances,
    fetchSubscriptions,
    handleExportCsv: () => exportSubscriptionsToCsv(filtered),
    ...actions,
    ...payment,
  };
}
