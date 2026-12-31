'use client';

import { useEffect, useMemo, useState } from 'react';
import type {
  WarmupCampaign,
  WarmupPool,
  WhatsAppInst,
} from './warmup-page-types';
import { buildChipGroupSummary } from './warmup-chip-grouping';
import {
  sortChipGroups,
  type ChipGroupEntry,
  type ChipSortOption,
} from './warmup-chip-sorting';

export function useWarmupDashboard() {
  const [campaigns, setCampaigns] = useState<WarmupCampaign[]>([]);
  const [pools, setPools] = useState<WarmupPool[]>([]);
  const [instances, setInstances] = useState<WhatsAppInst[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<ChipSortOption>('active_first');

  const fetchCampaigns = async () => {
    try {
      const res = await fetch('/api/warmup');
      if (res.ok) setCampaigns(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchInstancesList = async () => {
    try {
      const res = await fetch('/api/whatsapp/connect');
      if (res.ok) setInstances(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchPools = async () => {
    try {
      const res = await fetch('/api/warmup/pools');
      if (res.ok) setPools(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  const checkApiKeyStatus = async () => {
    try {
      const res = await fetch('/api/chatbot/config');
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.config) {
          setApiKeyConfigured(!!data.config.geminiApiKey);
        }
      }
    } catch (err) {
      console.error('Erro ao verificar API Key:', err);
    }
  };

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      await Promise.all([
        fetchCampaigns(),
        fetchPools(),
        fetchInstancesList(),
        checkApiKeyStatus(),
      ]);
      setLoading(false);
    };
    loadAll();
    const interval = setInterval(() => {
      fetchCampaigns();
      fetchPools();
      fetchInstancesList();
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const campaignsByChip = useMemo(() => {
    const ownMap = new Map<string, WarmupCampaign[]>();
    instances.forEach((inst) => ownMap.set(inst.name, []));
    campaigns.forEach((c) => {
      const list = ownMap.get(c.sourceInstance) ?? [];
      list.push(c);
      ownMap.set(c.sourceInstance, list);
    });

    const entries: ChipGroupEntry[] = Array.from(ownMap.entries()).map(
      ([instanceName, ownCampaigns]) => ({
        instanceName,
        ownCampaigns,
        summary: buildChipGroupSummary({
          instanceName,
          ownCampaigns,
          allCampaigns: campaigns,
          instances,
        }),
      })
    );

    return sortChipGroups(entries, instances, sortBy);
  }, [campaigns, instances, sortBy]);

  const handleQuickAction = async (
    id: string,
    action: 'pause' | 'resume' | 'stop'
  ) => {
    setActionLoading(id);
    try {
      const res = await fetch(`/api/warmup/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await fetchCampaigns();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Não foi possível executar esta ação.');
      }
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    if (
      !confirm(
        'Apagar permanentemente este aquecimento? Esta ação não pode ser desfeita.'
      )
    ) {
      return;
    }
    setActionLoading(id);
    try {
      const res = await fetch(`/api/warmup/${id}`, { method: 'DELETE' });
      if (res.ok) await fetchCampaigns();
    } finally {
      setActionLoading(null);
    }
  };

  const handlePoolQuickAction = async (
    id: string,
    action: 'pause' | 'resume' | 'stop'
  ) => {
    setActionLoading(id);
    try {
      const res = await fetch(`/api/warmup/pools/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) await fetchPools();
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeletePool = async (id: string) => {
    if (
      !confirm(
        'Apagar permanentemente este grupo P2P? Esta ação não pode ser desfeita.'
      )
    ) {
      return;
    }
    setActionLoading(id);
    try {
      const res = await fetch(`/api/warmup/pools/${id}`, { method: 'DELETE' });
      if (res.ok) await fetchPools();
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveCapacity = async (instanceName: string, capacity: number) => {
    try {
      const res = await fetch(`/api/whatsapp/instances/${instanceName}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxDailyLimit: capacity }),
      });
      if (res.ok) {
        await fetchInstancesList();
        return true;
      }
    } catch (e) {
      console.error('Erro ao salvar capacidade:', e);
    }
    return false;
  };

  return {
    campaigns,
    pools,
    instances,
    loading,
    actionLoading,
    apiKeyConfigured,
    campaignsByChip,
    sortBy,
    setSortBy,
    fetchCampaigns,
    fetchPools,
    handleQuickAction,
    handleDeleteCampaign,
    handlePoolQuickAction,
    handleDeletePool,
    handleSaveCapacity,
  };
}
