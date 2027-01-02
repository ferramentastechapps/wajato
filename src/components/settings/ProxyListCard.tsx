import React from 'react';
import { CopyMinus, Globe, Trash2 } from 'lucide-react';
import type { ProxyItem } from './ProxyCards';

function formatProxyLocation(proxy: ProxyItem): string | null {
  if (proxy.city && proxy.country) return `${proxy.city}, ${proxy.country}`;
  return proxy.country || proxy.city || null;
}

function ProxyRow({
  proxy,
  onDelete,
}: {
  proxy: ProxyItem;
  onDelete: (id: string) => void;
}) {
  const location = formatProxyLocation(proxy);
  const displayHost = proxy.url.includes('@')
    ? proxy.url.split('@')[1]
    : proxy.url;

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '0.75rem 1rem',
        background: proxy.inUse
          ? 'rgba(245,158,11,0.05)'
          : 'rgba(16,185,129,0.05)',
        border: `1px solid ${proxy.inUse ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)'}`,
        borderRadius: '8px',
      }}
    >
      <div style={{ flex: 1 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: '0.25rem',
          }}
        >
          <span style={{ fontSize: '0.9rem' }}>
            {proxy.inUse ? '🔴' : '🟢'}
          </span>
          <span
            style={{
              fontFamily: 'monospace',
              fontSize: '0.8rem',
              color: 'white',
            }}
          >
            {displayHost}
          </span>
          {proxy.isDuplicate && (
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: '4px',
                background: 'rgba(245,158,11,0.15)',
                color: '#f59e0b',
                border: '1px solid rgba(245,158,11,0.3)',
              }}
            >
              Repetido
            </span>
          )}
          {location && (
            <span
              style={{
                fontSize: '0.75rem',
                color: 'rgba(255,255,255,0.5)',
                marginLeft: '0.5rem',
              }}
            >
              📍 {location}
            </span>
          )}
        </div>
        {proxy.usedBy && (
          <div
            style={{
              fontSize: '0.7rem',
              color: 'rgba(255,255,255,0.4)',
              marginLeft: '1.5rem',
            }}
          >
            Usado por: <strong>{proxy.usedBy}</strong>
          </div>
        )}
      </div>

      {!proxy.inUse && (
        <button
          onClick={() => onDelete(proxy.id)}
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
  );
}

export function ProxyListCard({
  proxies,
  loading,
  freeCount,
  duplicateCount,
  deduplicating,
  onDelete,
  onDeleteUnused,
  onDeduplicate,
}: {
  proxies: ProxyItem[];
  loading: boolean;
  freeCount: number;
  duplicateCount: number;
  deduplicating: boolean;
  onDelete: (id: string) => void;
  onDeleteUnused: () => void;
  onDeduplicate: () => void;
}) {
  const dedupeLabel = deduplicating
    ? 'Removendo Repetidos...'
    : duplicateCount > 0
      ? `Remover Repetidos (${duplicateCount})`
      : 'Remover Repetidos';

  return (
    <div className="card-glass" style={{ padding: '1.5rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1rem',
          gap: '0.5rem',
          flexWrap: 'wrap',
        }}
      >
        <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>
          Proxies Cadastrados ({proxies.length})
        </h3>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {proxies.length > 0 && (
            <button
              className="btn btn-secondary"
              onClick={onDeduplicate}
              disabled={deduplicating}
              style={{
                fontSize: '0.75rem',
                padding: '0.4rem 0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                borderColor:
                  duplicateCount > 0 ? 'rgba(245,158,11,0.4)' : undefined,
                color: duplicateCount > 0 ? '#f59e0b' : undefined,
              }}
              title="Remove proxies repetidos e redistribui instâncias que compartilham o mesmo túnel"
            >
              <CopyMinus size={14} />
              {dedupeLabel}
            </button>
          )}

          {freeCount > 0 && (
            <button
              className="btn btn-secondary"
              onClick={onDeleteUnused}
              style={{
                fontSize: '0.75rem',
                padding: '0.4rem 0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <Trash2 size={14} />
              Remover Não Utilizados ({freeCount})
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div
          style={{
            textAlign: 'center',
            padding: '2rem',
            color: 'rgba(255,255,255,0.4)',
          }}
        >
          Carregando...
        </div>
      ) : proxies.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '3rem',
            color: 'rgba(255,255,255,0.4)',
          }}
        >
          <Globe size={48} style={{ opacity: 0.3, marginBottom: '1rem' }} />
          <div style={{ fontSize: '0.9rem' }}>
            Nenhum proxy cadastrado ainda
          </div>
        </div>
      ) : (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
        >
          {proxies.map((proxy) => (
            <ProxyRow key={proxy.id} proxy={proxy} onDelete={onDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
