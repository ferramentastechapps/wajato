'use client';

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Globe, Upload, Trash2, Check, X, AlertTriangle } from 'lucide-react';

interface Proxy {
  id: string;
  url: string;
  name: string | null;
  isActive: boolean;
  inUse: boolean;
  usedBy: string | null;
  createdAt: string;
}

export default function ProxiesPage() {
  const [proxies, setProxies] = useState<Proxy[]>([]);
  const [loading, setLoading] = useState(true);
  const [bulkText, setBulkText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ created: number; errors?: any[] } | null>(null);

  const fetchProxies = async () => {
    try {
      const res = await fetch('/api/proxies');
      if (res.ok) {
        const data = await res.json();
        setProxies(data);
      }
    } catch (err) {
      console.error(err);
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
      // Parseia formato host:port:user:pass
      const lines = bulkText.trim().split('\n').filter(l => l.trim());
      const urls = lines.map(line => {
        const parts = line.trim().split(':');
        if (parts.length === 4) {
          const [host, port, user, pass] = parts;
          return `http://${user}:${pass}@${host}:${port}`;
        }
        return line.trim();
      });

      const res = await fetch('/api/proxies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls }),
      });

      const data = await res.json();
      setImportResult(data);

      if (data.created > 0) {
        setBulkText('');
        await fetchProxies();
      }
    } catch (err: any) {
      alert('Erro ao importar proxies: ' + err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remover este proxy?')) return;

    try {
      await fetch(`/api/proxies/${id}`, { method: 'DELETE' });
      await fetchProxies();
    } catch (err) {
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
    } catch (err) {
      alert('Erro ao remover proxies');
    }
  };

  const freeProxies = proxies.filter(p => !p.inUse && p.isActive);
  const usedProxies = proxies.filter(p => p.inUse);

  return (
    <AppLayout title="Gerenciar Proxies">
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Globe size={24} color="#3b82f6" />
            Gerenciar Proxies
          </h1>
          <p className="page-description">
            Cadastre proxies HTTP/SOCKS5 para proteger seus números do WhatsApp.
          </p>
        </div>
      </div>

      {/* Estatísticas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="card-glass" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', marginBottom: '0.25rem' }}>
            Total Cadastrados
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#3b82f6' }}>
            {proxies.length}
          </div>
        </div>

        <div className="card-glass" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', marginBottom: '0.25rem' }}>
            Proxies Livres
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981' }}>
            {freeProxies.length}
          </div>
        </div>

        <div className="card-glass" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', marginBottom: '0.25rem' }}>
            Em Uso
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#f59e0b' }}>
            {usedProxies.length}
          </div>
        </div>
      </div>

      {/* Importação em Lote */}
      <div className="card-glass" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <Upload size={18} color="#3b82f6" />
          <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>Importar Proxies em Lote</h3>
        </div>

        <textarea
          className="form-input"
          placeholder="Cole os proxies aqui (um por linha)&#10;Formato: host:port:user:pass&#10;Exemplo:&#10;proxy.com.br:11000:user:pass&#10;proxy.com.br:11001:user:pass"
          rows={8}
          value={bulkText}
          onChange={e => setBulkText(e.target.value)}
          style={{
            width: '100%',
            fontFamily: 'monospace',
            fontSize: '0.8rem',
            marginBottom: '1rem',
            resize: 'vertical',
          }}
        />

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button
            className="btn btn-primary"
            onClick={handleBulkImport}
            disabled={importing || !bulkText.trim()}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Upload size={16} />
            {importing ? 'Importando...' : 'Importar Proxies'}
          </button>

          {importResult && (
            <div style={{
              padding: '0.5rem 0.75rem',
              borderRadius: '6px',
              fontSize: '0.8rem',
              fontWeight: 600,
              background: importResult.errors && importResult.errors.length > 0 ? 'rgba(245,158,11,0.1)' : 'rgba(16,185,129,0.1)',
              color: importResult.errors && importResult.errors.length > 0 ? '#f59e0b' : '#10b981',
              border: `1px solid ${importResult.errors && importResult.errors.length > 0 ? 'rgba(245,158,11,0.2)' : 'rgba(16,185,129,0.2)'}`,
            }}>
              {importResult.errors && importResult.errors.length > 0 ? (
                <>
                  <AlertTriangle size={14} style={{ display: 'inline', marginRight: 4 }} />
                  {importResult.created} importados, {importResult.errors.length} erros
                </>
              ) : (
                <>
                  <Check size={14} style={{ display: 'inline', marginRight: 4 }} />
                  {importResult.created} proxies importados!
                </>
              )}
            </div>
          )}
        </div>

        {importResult?.errors && importResult.errors.length > 0 && (
          <div style={{
            marginTop: '1rem',
            padding: '0.75rem',
            background: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: '6px',
            maxHeight: '150px',
            overflowY: 'auto',
          }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#ef4444', marginBottom: '0.5rem' }}>
              Erros encontrados:
            </div>
            {importResult.errors.map((err, i) => (
              <div key={i} style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.6)', marginBottom: '0.25rem' }}>
                • {err.url}: {err.error}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lista de Proxies */}
      <div className="card-glass" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>
            Proxies Cadastrados ({proxies.length})
          </h3>

          {freeProxies.length > 0 && (
            <button
              className="btn btn-secondary"
              onClick={handleDeleteUnused}
              style={{ fontSize: '0.75rem', padding: '0.4rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Trash2 size={14} />
              Remover Não Utilizados ({freeProxies.length})
            </button>
          )}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'rgba(255,255,255,0.4)' }}>
            Carregando...
          </div>
        ) : proxies.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'rgba(255,255,255,0.4)' }}>
            <Globe size={48} style={{ opacity: 0.3, marginBottom: '1rem' }} />
            <div style={{ fontSize: '0.9rem' }}>Nenhum proxy cadastrado ainda</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {proxies.map(proxy => (
              <div
                key={proxy.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.75rem 1rem',
                  background: proxy.inUse ? 'rgba(245,158,11,0.05)' : 'rgba(16,185,129,0.05)',
                  border: `1px solid ${proxy.inUse ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)'}`,
                  borderRadius: '8px',
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <span style={{ fontSize: '0.9rem' }}>
                      {proxy.inUse ? '🔴' : '🟢'}
                    </span>
                    <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: 'white' }}>
                      {proxy.url.includes('@') ? proxy.url.split('@')[1] : proxy.url}
                    </span>
                  </div>
                  {proxy.usedBy && (
                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', marginLeft: '1.5rem' }}>
                      Usado por: <strong>{proxy.usedBy}</strong>
                    </div>
                  )}
                </div>

                {!proxy.inUse && (
                  <button
                    onClick={() => handleDelete(proxy.id)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#ef4444',
                      cursor: 'pointer',
                      padding: '0.25rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    title="Remover proxy"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
