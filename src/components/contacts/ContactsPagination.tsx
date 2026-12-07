'use client';

import React from 'react';

export function ContactsPagination({
  page,
  limit,
  totalContacts,
  totalPages,
  loading,
  onPageChange,
  onLimitChange,
}: {
  page: number;
  limit: number;
  totalContacts: number;
  totalPages: number;
  loading: boolean;
  onPageChange: (nextPage: number) => void;
  onLimitChange: (nextLimit: number) => void;
}) {
  if (totalContacts <= 0) return null;

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '0.875rem 1.5rem',
        borderTop: '1px solid var(--border)',
        backgroundColor: 'rgba(255,255,255,0.01)',
        flexWrap: 'wrap',
        gap: '0.75rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          fontSize: '0.8125rem',
          color: '#9ca3af',
        }}
      >
        <span>
          Mostrando <strong>{((page - 1) * limit + 1).toLocaleString()}</strong>{' '}
          a{' '}
          <strong>
            {Math.min(page * limit, totalContacts).toLocaleString()}
          </strong>{' '}
          de <strong>{totalContacts.toLocaleString()}</strong>
        </span>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            marginLeft: '0.5rem',
          }}
        >
          Exibir:
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="input-control"
            style={{
              padding: '0.2rem 0.5rem',
              width: 'auto',
              fontSize: '0.8125rem',
              height: 'auto',
              background: 'rgba(255,255,255,0.05)',
              borderColor: 'var(--border)',
              color: 'white',
              borderRadius: 4,
            }}
          >
            {[50, 100, 200, 500, 1000, 5000].map((v) => (
              <option key={v} value={v} style={{ background: '#121318' }}>
                {v.toLocaleString()}
              </option>
            ))}
          </select>
        </span>
      </div>
      {totalPages > 1 && (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button
            className="btn btn-secondary"
            style={{ padding: '0.3rem 0.7rem', fontSize: '0.8125rem' }}
            onClick={() => onPageChange(Math.max(page - 1, 1))}
            disabled={page === 1 || loading}
          >
            Anterior
          </button>
          <span style={{ fontSize: '0.8125rem', color: '#e5e7eb' }}>
            Página <strong>{page}</strong> de <strong>{totalPages}</strong>
          </span>
          <button
            className="btn btn-secondary"
            style={{ padding: '0.3rem 0.7rem', fontSize: '0.8125rem' }}
            onClick={() => onPageChange(Math.min(page + 1, totalPages))}
            disabled={page === totalPages || loading}
          >
            Próxima
          </button>
        </div>
      )}
    </div>
  );
}
