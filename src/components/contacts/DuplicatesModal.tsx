'use client';

import React, { useEffect, useState } from 'react';
import { Check, Layers, Merge, RefreshCw, Trash2, X } from 'lucide-react';
import { ContactAvatar } from './ContactsPrimitives';
import type { DuplicateGroup } from './contacts-types';

export function DuplicatesModal({
  onClose,
  onChanged,
}: {
  onClose: () => void;
  onChanged: () => void;
}) {
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([]);
  const [duplicatesTotal, setDuplicatesTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchDuplicates = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/contacts/duplicates');
      const data = await res.json();
      setDuplicates(data.duplicates || []);
      setDuplicatesTotal(data.groups || 0);
    } catch {
      setDuplicates([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDuplicates();
  }, []);

  const handleDeleteDuplicate = async (id: string) => {
    try {
      await fetch(`/api/contacts?id=${id}`, { method: 'DELETE' });
      fetchDuplicates();
      onChanged();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 580 }}>
        <div className="modal-header">
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'rgba(99,102,241,0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Layers size={18} color="#6366f1" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>
                Análise de Duplicatas
              </h3>
              {!loading && (
                <p style={{ margin: 0, fontSize: '0.78rem', color: '#6b7280' }}>
                  {duplicatesTotal > 0
                    ? `${duplicatesTotal} grupos com possíveis duplicatas`
                    : 'Nenhuma duplicata encontrada'}
                </p>
              )}
            </div>
          </div>
          <X className="modal-close" onClick={onClose} />
        </div>
        <div
          className="modal-body"
          style={{ maxHeight: '65vh', overflowY: 'auto' }}
        >
          {loading ? (
            <div
              style={{
                textAlign: 'center',
                padding: '3rem',
                color: '#6b7280',
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  border: '3px solid rgba(99,102,241,0.15)',
                  borderTopColor: '#6366f1',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  margin: '0 auto 1rem',
                }}
              />
              Analisando contatos...
            </div>
          ) : duplicates.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '3rem',
                color: '#6b7280',
              }}
            >
              <Check
                size={40}
                color="#22c55e"
                style={{ marginBottom: '1rem' }}
              />
              <p style={{ fontWeight: 600, color: '#22c55e' }}>
                Nenhuma duplicata encontrada!
              </p>
              <p style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>
                Todos os nomes de contatos são únicos.
              </p>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
              }}
            >
              {duplicates.map((group, gi) => (
                <div
                  key={gi}
                  style={{
                    padding: '1rem',
                    borderRadius: 10,
                    background: 'rgba(99,102,241,0.05)',
                    border: '1px solid rgba(99,102,241,0.15)',
                  }}
                >
                  <p
                    style={{
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      marginBottom: '0.75rem',
                      color: '#a5b4fc',
                    }}
                  >
                    <Merge
                      size={13}
                      style={{ display: 'inline', marginRight: '0.4rem' }}
                    />
                    &quot;{group.name}&quot; — {group.contacts.length} contatos
                    similares
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.4rem',
                    }}
                  >
                    {group.contacts.map((c) => (
                      <div
                        key={c.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '1rem',
                          padding: '0.5rem 0.75rem',
                          background: 'rgba(255,255,255,0.03)',
                          borderRadius: 8,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.6rem',
                            minWidth: 0,
                          }}
                        >
                          <ContactAvatar name={c.name} size={28} />
                          <div style={{ minWidth: 0 }}>
                            <p
                              style={{
                                fontWeight: 500,
                                fontSize: '0.825rem',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {c.name}
                            </p>
                            <p
                              style={{
                                fontFamily: 'monospace',
                                fontSize: '0.75rem',
                                color: '#6b7280',
                              }}
                            >
                              {c.phone}
                            </p>
                          </div>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            gap: '0.35rem',
                            flexShrink: 0,
                          }}
                        >
                          {c.group && (
                            <span
                              style={{
                                fontSize: '0.7rem',
                                padding: '0.15rem 0.5rem',
                                background: 'rgba(59,130,246,0.1)',
                                color: '#60a5fa',
                                borderRadius: 999,
                              }}
                            >
                              {c.group.name}
                            </span>
                          )}
                          <button
                            onClick={() => handleDeleteDuplicate(c.id)}
                            style={{
                              color: '#ef4444',
                              padding: '0.2rem 0.5rem',
                              background: 'rgba(239,68,68,0.08)',
                              border: '1px solid rgba(239,68,68,0.2)',
                              borderRadius: 6,
                              cursor: 'pointer',
                              fontSize: '0.75rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                            }}
                          >
                            <Trash2 size={11} /> Excluir
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button
            className="btn btn-secondary"
            onClick={fetchDuplicates}
            disabled={loading}
          >
            <RefreshCw size={13} /> Reanalisar
          </button>
          <button className="btn btn-primary" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
