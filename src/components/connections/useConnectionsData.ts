'use client';

import { useEffect, useState } from 'react';
import { logger } from '@/lib/logger';
import type { CompanyOption, Instance, ProxyOption } from './connections-types';
import { useInstanceToggles } from './useInstanceToggles';
import { usePairingCode } from './usePairingCode';

function toLogError(err: unknown): Error | Record<string, string> {
  return err instanceof Error ? err : { error: String(err) };
}

function mergeOrderedInstances(prev: Instance[], data: Instance[]): Instance[] {
  if (prev.length === 0) {
    return [...data].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    );
  }
  const orderMap = new Map(prev.map((inst, idx) => [inst.name, idx]));
  return [...data].sort((a, b) => {
    const indexA = orderMap.get(a.name) ?? 9999;
    const indexB = orderMap.get(b.name) ?? 9999;
    if (indexA !== indexB) return indexA - indexB;
    return a.name.localeCompare(b.name, undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  });
}

function formatProxyUrl(rawProxy: string): string {
  const formattedProxy = rawProxy.trim();
  if (
    !formattedProxy ||
    formattedProxy.startsWith('http://') ||
    formattedProxy.startsWith('https://') ||
    formattedProxy.startsWith('socks5://')
  ) {
    return formattedProxy;
  }
  const parts = formattedProxy.split(':');
  return parts.length === 4
    ? `http://${parts[2]}:${parts[3]}@${parts[0]}:${parts[1]}`
    : `http://${formattedProxy}`;
}

async function loadCompaniesList(): Promise<CompanyOption[] | null> {
  try {
    const res = await fetch('/api/companies');
    if (!res.ok) return null;
    const data = await res.json();
    return (data.companies || []).map((c: CompanyOption) => ({
      id: c.id,
      name: c.name,
    }));
  } catch (err) {
    logger.error('Erro ao buscar empresas:', toLogError(err));
    return null;
  }
}

async function loadActiveProxiesList(): Promise<ProxyOption[] | null> {
  try {
    const res = await fetch('/api/proxies');
    if (!res.ok) return null;
    const data = await res.json();
    return data.filter((p: ProxyOption & { isActive?: boolean }) => p.isActive);
  } catch (err) {
    logger.error('Erro ao buscar proxies:', toLogError(err));
    return null;
  }
}

type ReconnectFeedback = {
  type: 'success' | 'warning' | 'error';
  message: string;
};

async function requestReconnectAll(): Promise<{
  ok: boolean;
  feedback: ReconnectFeedback;
}> {
  const res = await fetch('/api/whatsapp/reconnect-all', { method: 'POST' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      feedback: {
        type: 'error',
        message: data?.message || 'Erro ao reconectar os chips.',
      },
    };
  }
  const total = Number(data.total || 0);
  const connectedCount = Number(data.connectedCount || 0);
  const disconnectedNames: string[] = Array.isArray(data.disconnectedNames)
    ? data.disconnectedNames
    : [];
  const feedback: ReconnectFeedback =
    disconnectedNames.length === 0
      ? {
          type: 'success',
          message: `${connectedCount} de ${total} chips conectados com sucesso.`,
        }
      : {
          type: 'warning',
          message: `${connectedCount} de ${total} conectados. Ainda desconectados: ${disconnectedNames.join(', ')}.`,
        };
  return { ok: true, feedback };
}

export function useConnectionsData() {
  const [instances, setInstances] = useState<Instance[]>([]);
  const [loading, setLoading] = useState(true);
  const [availableProxies, setAvailableProxies] = useState<ProxyOption[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [reconnectingAll, setReconnectingAll] = useState(false);
  const [reconnectFeedback, setReconnectFeedback] =
    useState<ReconnectFeedback | null>(null);

  const fetchInstances = async () => {
    try {
      const res = await fetch('/api/whatsapp/instances');
      if (res.ok) {
        const data: Instance[] = await res.json();
        setInstances((prev) => mergeOrderedInstances(prev, data));
      }
    } catch (err) {
      logger.error('Erro ao buscar instâncias:', toLogError(err));
    } finally {
      setLoading(false);
    }
  };

  const fetchCompanies = async () => {
    const list = await loadCompaniesList();
    if (list) setCompanies(list);
  };

  const fetchAvailableProxies = async () => {
    const list = await loadActiveProxiesList();
    if (list) setAvailableProxies(list);
  };

  useEffect(() => {
    fetchInstances();
    fetchCompanies();
    fetchAvailableProxies();
    const interval = setInterval(fetchInstances, 10000);
    return () => clearInterval(interval);
  }, []);

  const toggles = useInstanceToggles(instances, fetchInstances);
  const pairing = usePairingCode();

  const handleUpdateProxy = async (name: string, rawProxy: string) => {
    const formattedProxy = formatProxyUrl(rawProxy);
    setActionLoading(name);
    try {
      const res = await fetch(`/api/whatsapp/instances/${name}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proxy: formattedProxy || null }),
      });
      if (res.ok) {
        await Promise.all([fetchInstances(), fetchAvailableProxies()]);
        return true;
      }
      const errData = await res.json().catch(() => ({}));
      alert(errData?.error || 'Erro ao atualizar proxy da conexão.');
    } catch (err) {
      logger.error('Erro ao atualizar proxy:', toLogError(err));
      alert('Erro de conexão ao atualizar proxy.');
    } finally {
      setActionLoading(null);
    }
    return false;
  };

  const handleRefresh = async (name: string) => {
    setActionLoading(name);
    try {
      await fetch(`/api/whatsapp/instances/${name}`);
      await fetchInstances();
    } catch (err) {
      logger.error('Erro ao atualizar instância:', toLogError(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleLogout = async (name: string) => {
    if (!confirm('Deseja realmente desconectar este chip do WhatsApp?')) return;
    setActionLoading(name);
    try {
      await fetch(`/api/whatsapp/instances/${name}/logout`, { method: 'POST' });
      pairing.setPairingCodes((prev) => {
        const { [name]: _removed, ...rest } = prev;
        return rest;
      });
      await fetchInstances();
    } catch (err) {
      logger.error('Erro ao desconectar instância:', toLogError(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (name: string) => {
    if (
      !confirm(
        'ATENÇÃO: Excluir a conexão removerá todos os dados locais e de aquecimento dela. Confirmar exclusão?'
      )
    ) {
      return;
    }
    setActionLoading(name);
    try {
      await fetch(`/api/whatsapp/instances/${name}`, { method: 'DELETE' });
      await Promise.all([fetchInstances(), fetchAvailableProxies()]);
    } catch (err) {
      logger.error('Erro ao excluir instância:', toLogError(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleForceSync = async (name: string) => {
    setActionLoading(name);
    try {
      const res = await fetch(`/api/whatsapp/instances/${name}/sync`, {
        method: 'POST',
      });
      if (res.ok) await fetchInstances();
      else alert('Falha ao sincronizar status da instância');
    } catch (err) {
      logger.error('Erro ao sincronizar instância:', toLogError(err));
      alert('Erro ao sincronizar');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReconnectAll = async () => {
    const hasOffline = instances.some((i) => i.status !== 'CONNECTED');
    const confirmMsg =
      'Todos os chips já constam como conectados. Deseja reiniciar o gateway e reconectar mesmo assim?';
    if (!hasOffline && !confirm(confirmMsg)) return;

    setReconnectingAll(true);
    setReconnectFeedback(null);
    try {
      const { ok, feedback } = await requestReconnectAll();
      if (ok) await fetchInstances();
      setReconnectFeedback(feedback);
    } catch (err) {
      logger.error('Erro ao reconectar chips:', toLogError(err));
      setReconnectFeedback({
        type: 'error',
        message: 'Erro de conexão ao tentar reconectar os chips.',
      });
    } finally {
      setReconnectingAll(false);
    }
  };

  return {
    instances,
    loading,
    availableProxies,
    companies,
    actionLoading,
    reconnectingAll,
    reconnectFeedback,
    clearReconnectFeedback: () => setReconnectFeedback(null),
    ...pairing,
    ...toggles,
    fetchInstances,
    fetchAvailableProxies,
    handleUpdateProxy,
    handleRefresh,
    handleLogout,
    handleDelete,
    handleForceSync,
    handleReconnectAll,
  };
}
