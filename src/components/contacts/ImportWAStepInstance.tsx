'use client';

import React from 'react';
import type { WAInstance } from './contacts-types';

export function ImportWAStepInstance({
  waLoading,
  waInstances,
  waSelectedInstance,
  waError,
  onSelectInstance,
}: {
  waLoading: boolean;
  waInstances: WAInstance[];
  waSelectedInstance: string;
  waError: string;
  onSelectInstance: (name: string) => void;
}) {
  if (waLoading) {
    return (
      <div
        style={{ textAlign: 'center', padding: '2.5rem 0', color: '#6b7280' }}
      >
        <div
          style={{
            width: 32,
            height: 32,
            border: '3px solid rgba(59, 130, 246,0.15)',
            borderTopColor: '#3b82f6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 1rem',
          }}
        />
        <p style={{ margin: 0, fontSize: '0.9rem' }}>
          Buscando instâncias conectadas...
        </p>
      </div>
    );
  }
  if (waInstances.length === 0 && !waError) {
    return (
      <p style={{ color: '#6b7280', textAlign: 'center', padding: '1.5rem 0' }}>
        Nenhuma instância conectada.
      </p>
    );
  }
  return (
    <div>
      <label className="form-label">Instância conectada</label>
      <select
        id="wa-instance-select"
        className="input-control"
        value={waSelectedInstance}
        onChange={(e) => onSelectInstance(e.target.value)}
      >
        <option value="">Selecione uma instância...</option>
        {waInstances.map((i) => (
          <option key={i.name} value={i.name}>
            {i.name}
          </option>
        ))}
      </select>
      <p style={{ fontSize: '0.78rem', color: '#6b7280', marginTop: '0.5rem' }}>
        Apenas instâncias com status{' '}
        <strong style={{ color: '#10b981' }}>CONECTADO</strong> são exibidas.
      </p>
    </div>
  );
}
