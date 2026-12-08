import React from 'react';
import { Globe, Trash2 } from 'lucide-react';
import type { ProxyItem } from './ProxyCards';

export function ProxyListCard({
  proxies,
  loading,
  freeCount,
  onDelete,
  onDeleteUnused,
}: {
  proxies: ProxyItem[];
  loading: boolean;
  freeCount: number;
  onDelete: (id: string) => void;
  onDeleteUnused: () => void;
}) {
  return (
    <div className="card-glass" style={{ padding: '1.5rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1rem',
        }}
      >
        <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>
          Proxies Cadastrados ({proxies.length})
        </h3>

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
            <div
              key={proxy.id}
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
                    {proxy.url.includes('@')
                      ? proxy.url.split('@')[1]
                      : proxy.url}
                  </span>
                  {(proxy.city || proxy.country) && (
                    <span
                      style={{
                        fontSize: '0.75rem',
                        color: 'rgba(255,255,255,0.5)',
                        marginLeft: '0.5rem',
                      }}
                    >
                      📍 {proxy.city && proxy.country
                        ? `${proxy.city}, ${proxy.country}`
                        : proxy.country || proxy.city}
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
          ))}
        </div>
      )}
    </div>
  );
}
