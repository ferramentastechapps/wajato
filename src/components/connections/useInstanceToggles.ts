'use client';

import { useState } from 'react';
import type { Instance } from './connections-types';

export function useInstanceToggles(
  instances: Instance[],
  fetchInstances: () => Promise<void>
) {
  const [savingCompany, setSavingCompany] = useState<Record<string, boolean>>(
    {}
  );
  const [allowCampaignsState, setAllowCampaignsState] = useState<
    Record<string, boolean>
  >({});
  const [savingAllowCampaigns, setSavingAllowCampaigns] = useState<
    Record<string, boolean>
  >({});
  const [isOfficialState, setIsOfficialState] = useState<
    Record<string, boolean>
  >({});
  const [savingIsOfficial, setSavingIsOfficial] = useState<
    Record<string, boolean>
  >({});
  const [autoWarmupState, setAutoWarmupState] = useState<
    Record<string, boolean>
  >({});
  const [savingAutoWarmup, setSavingAutoWarmup] = useState<
    Record<string, boolean>
  >({});

  const handleToggleAllowCampaigns = async (name: string, value: boolean) => {
    setAllowCampaignsState((prev) => ({ ...prev, [name]: value }));
    setSavingAllowCampaigns((prev) => ({ ...prev, [name]: true }));
    const clearKey = () =>
      setAllowCampaignsState((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    try {
      const res = await fetch(`/api/whatsapp/instances/${name}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowCampaigns: value }),
      });
      if (!res.ok) {
        clearKey();
        const data = await res.json();
        alert(data.error || 'Erro ao atualizar permissão de disparo.');
      } else {
        await fetchInstances();
        clearKey();
      }
    } catch {
      clearKey();
      alert('Erro de conexão ao atualizar permissão.');
    } finally {
      setSavingAllowCampaigns((prev) => ({ ...prev, [name]: false }));
    }
  };

  const handleToggleIsOfficial = async (
    name: string,
    value: boolean,
    companyId: string | null
  ) => {
    setIsOfficialState((prev) => {
      const next = { ...prev, [name]: value };
      if (value && companyId) {
        for (const other of instances) {
          if (other.name !== name && other.companyId === companyId) {
            next[other.name] = false;
          }
        }
      }
      return next;
    });
    setSavingIsOfficial((prev) => ({ ...prev, [name]: true }));
    try {
      const res = await fetch(`/api/whatsapp/instances/${name}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOfficial: value }),
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || 'Erro ao atualizar instância oficial.');
      }
      await fetchInstances();
      setIsOfficialState({});
    } catch {
      setIsOfficialState({});
      alert('Erro de conexão ao atualizar instância oficial.');
    } finally {
      setSavingIsOfficial((prev) => ({ ...prev, [name]: false }));
    }
  };

  const handleToggleAutoWarmup = async (name: string, value: boolean) => {
    setAutoWarmupState((prev) => ({ ...prev, [name]: value }));
    setSavingAutoWarmup((prev) => ({ ...prev, [name]: true }));
    const clearKey = () =>
      setAutoWarmupState((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    try {
      const res = await fetch(`/api/whatsapp/instances/${name}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoWarmup: value }),
      });
      if (!res.ok) {
        clearKey();
        const data = await res.json();
        alert(data.error || 'Erro ao atualizar auto-aquecimento.');
      } else {
        if (value) {
          try {
            await fetch('/api/warmup/auto-create', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ instanceName: name }),
            });
          } catch (err) {
            console.error('Erro ao criar campanha automática:', err);
          }
        }
        await fetchInstances();
        clearKey();
      }
    } catch {
      clearKey();
      alert('Erro de conexão ao atualizar auto-aquecimento.');
    } finally {
      setSavingAutoWarmup((prev) => ({ ...prev, [name]: false }));
    }
  };

  const handleUpdateInstanceCompany = async (
    name: string,
    companyId: string
  ) => {
    setSavingCompany((prev) => ({ ...prev, [name]: true }));
    try {
      const res = await fetch(`/api/whatsapp/instances/${name}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId: companyId || null }),
      });
      if (res.ok) await fetchInstances();
      else {
        const data = await res.json();
        alert(data.error || 'Erro ao vincular empresa à conexão.');
      }
    } catch (err) {
      console.error(err);
      alert('Erro de conexão ao vincular empresa.');
    } finally {
      setSavingCompany((prev) => ({ ...prev, [name]: false }));
    }
  };

  return {
    savingCompany,
    allowCampaignsState,
    savingAllowCampaigns,
    isOfficialState,
    savingIsOfficial,
    autoWarmupState,
    savingAutoWarmup,
    handleToggleAllowCampaigns,
    handleToggleIsOfficial,
    handleToggleAutoWarmup,
    handleUpdateInstanceCompany,
  };
}
