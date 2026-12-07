'use client';

import React, { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import {
  ImportProxyResult,
  ProxyImportCard,
  ProxyItem,
  ProxyStatsRow,
} from '@/components/settings/ProxyCards';
import { ProxyListCard } from '@/components/settings/ProxyListCard';
import { logger } from '@/lib/logger';

export default function ProxiesPage() {
  const [proxies, setProxies] = useState<ProxyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [bulkText, setBulkText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportProxyResult | null>(
    null
  );

  const fetchProxies = async () => {
    try {
      const res = await fetch('/api/proxies');
      if (res.ok) setProxies(await res.json());
    } catch (err) {
      logger.error('Erro ao carregar proxies', {
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProxies();
  }, []);

  const handleBulkImport = async () => {
    if (!bulkText.trim()) return;
    setImporting(true);
    setImportResult(null);
    try {
      const urls = bulkText
        .trim()
        .split('\n')
        .filter((l) => l.trim())
        .map((line) => {
          const parts = line.trim().split(':');
          if (parts.length === 4) {
            return `http://${parts[2]}:${parts[3]}@${parts[0]}:${parts[1]}`;
          }
          return line.trim();
        });

      const res = await fetch('/api/proxies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls }),
      });
      const data = (await res.json()) as ImportProxyResult;
      setImportResult(data);
      if (data.created > 0) {
        setBulkText('');
        await fetchProxies();
      }
    } catch (err: unknown) {
      alert(
        'Erro ao importar proxies: ' +
          (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remover este proxy?')) return;
    try {
      await fetch(`/api/proxies/${id}`, { method: 'DELETE' });
      await fetchProxies();
    } catch {
      alert('Erro ao remover proxy');
    }
  };

  const handleDeleteUnused = async () => {
    if (!confirm('Remover TODOS os proxies não utilizados?')) return;
    try {
      const res = await fetch('/api/proxies', { method: 'DELETE' });
      const data = await res.json();
      alert(`${data.deleted} proxies removidos`);
      await fetchProxies();
    } catch {
      alert('Erro ao remover proxies');
    }
  };

  const freeProxies = proxies.filter((p) => !p.inUse && p.isActive);
  const usedProxies = proxies.filter((p) => p.inUse);

  return (
    <AppLayout title="Gerenciar Proxies">
      <div className="page-header">
        <div>
          <h1
            className="page-title"
            style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}
          >
            <Globe size={24} color="#3b82f6" />
            Gerenciar Proxies
          </h1>
          <p className="page-description">
            Cadastre proxies HTTP/SOCKS5 para proteger seus números do WhatsApp.
          </p>
        </div>
      </div>

      <ProxyStatsRow
        total={proxies.length}
        freeCount={freeProxies.length}
        usedCount={usedProxies.length}
      />
      <ProxyImportCard
        bulkText={bulkText}
        importing={importing}
        importResult={importResult}
        onTextChange={setBulkText}
        onImport={handleBulkImport}
      />
      <ProxyListCard
        proxies={proxies}
        loading={loading}
        freeCount={freeProxies.length}
        onDelete={handleDelete}
        onDeleteUnused={handleDeleteUnused}
      />
    </AppLayout>
  );
}
