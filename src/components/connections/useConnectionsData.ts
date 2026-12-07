'use client';

import { useEffect, useState } from 'react';
import type { CompanyOption, Instance, ProxyOption } from './connections-types';
import { useInstanceToggles } from './useInstanceToggles';
import { usePairingCode } from './usePairingCode';

export function useConnectionsData() {
  const [instances, setInstances] = useState<Instance[]>([]);
  const [loading, setLoading] = useState(true);
  const [availableProxies, setAvailableProxies] = useState<ProxyOption[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchInstances = async () => {
    try {
      const res = await fetch('/api/whatsapp/instances');
      if (res.ok) {
        const data: Instance[] = await res.json();
        setInstances((prev) => {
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
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCompanies = async () => {
    try {
      const res = await fetch('/api/companies');
      if (res.ok) {
        const data = await res.json();
        setCompanies(
          (data.companies || []).map((c: CompanyOption) => ({
            id: c.id,
            name: c.name,
          }))
        );
      }
    } catch (err) {
      console.error('Erro ao buscar empresas:', err);
    }
  };

  const fetchAvailableProxies = async () => {
    try {
      const res = await fetch('/api/proxies');
      if (res.ok) {
        const data = await res.json();
        setAvailableProxies(
          data.filter((p: ProxyOption & { isActive?: boolean }) => p.isActive)
        );
      }
    } catch (err) {
      console.error('Erro ao buscar proxies:', err);
    }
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
    let formattedProxy = rawProxy.trim();
    if (
      formattedProxy &&
      !formattedProxy.startsWith('http://') &&
      !formattedProxy.startsWith('https://') &&
      !formattedProxy.startsWith('socks5://')
    ) {
      const parts = formattedProxy.split(':');
      formattedProxy =
        parts.length === 4
          ? `http://${parts[2]}:${parts[3]}@${parts[0]}:${parts[1]}`
          : `http://${formattedProxy}`;
    }
    setActionLoading(name);
    try {
      const res = await fetch(`/api/whatsapp/instances/${name}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proxy: formattedProxy || null }),
      });
      if (res.ok) {
        await fetchInstances();
        return true;
      }
      alert('Erro ao atualizar proxy da conexão.');
    } catch (err) {
      console.error(err);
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
      console.error(err);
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
        const next = { ...prev };
        delete next[name];
        return next;
      });
      await fetchInstances();
    } catch (err) {
      console.error(err);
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
      await fetchInstances();
    } catch (err) {
      console.error(err);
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
      console.error(err);
      alert('Erro ao sincronizar');
    } finally {
      setActionLoading(null);
    }
  };

  return {
    instances,
    loading,
    availableProxies,
    companies,
    actionLoading,
    ...pairing,
    ...toggles,
    fetchInstances,
    fetchAvailableProxies,
    handleUpdateProxy,
    handleRefresh,
    handleLogout,
    handleDelete,
    handleForceSync,
  };
}
