'use client';

import { useEffect, useMemo, useState } from 'react';
import type {
  WarmupCampaign,
  WarmupPool,
  WhatsAppInst,
} from './warmup-page-types';

export function useWarmupDashboard() {
  const [campaigns, setCampaigns] = useState<WarmupCampaign[]>([]);
  const [pools, setPools] = useState<WarmupPool[]>([]);
  const [instances, setInstances] = useState<WhatsAppInst[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean>(true);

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
    const map = new Map<string, WarmupCampaign[]>();
    instances.forEach((inst) => map.set(inst.name, []));
    campaigns.forEach((c) => {
      const key = c.sourceInstance;
      const list = map.get(key) ?? [];
      list.push(c);
      map.set(key, list);
    });
    return Array.from(map.entries()).sort(
      ([nameA, campaignsA], [nameB, campaignsB]) => {
        const instA = instances.find((i) => i.name === nameA);
        const instB = instances.find((i) => i.name === nameB);
        const aRunning = campaignsA.some((c) => c.status === 'RUNNING') ? 0 : 1;
        const bRunning = campaignsB.some((c) => c.status === 'RUNNING') ? 0 : 1;
        if (aRunning !== bRunning) return aRunning - bRunning;
        const aConnected = instA?.status === 'CONNECTED' ? 0 : 1;
        const bConnected = instB?.status === 'CONNECTED' ? 0 : 1;
        return aConnected - bConnected;
      }
    );
  }, [campaigns, instances]);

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
      if (res.ok) await fetchCampaigns();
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
    fetchCampaigns,
    fetchPools,
    handleQuickAction,
    handleDeleteCampaign,
    handlePoolQuickAction,
    handleDeletePool,
    handleSaveCapacity,
  };
}
