import React from 'react';
import { AlertTriangle, Check, Upload } from 'lucide-react';

export interface ProxyItem {
  id: string;
  url: string;
  name: string | null;
  country: string | null;
  city: string | null;
  lastCheck: string | null;
  isActive: boolean;
  inUse: boolean;
  usedBy: string | null;
  isDuplicate?: boolean;
  createdAt: string;
}

export interface ImportProxyResult {
  created: number;
  errors?: Array<{ url: string; error: string }>;
}

export function ProxyStatsRow({
  total,
  freeCount,
  usedCount,
}: {
  total: number;
  freeCount: number;
  usedCount: number;
}) {
  const cards = [
    { label: 'Total Cadastrados', value: total, color: '#3b82f6' },
    { label: 'Proxies Livres', value: freeCount, color: '#10b981' },
    { label: 'Em Uso', value: usedCount, color: '#f59e0b' },
  ];
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '1rem',
        marginBottom: '1.5rem',
      }}
    >
      {cards.map((card) => (
        <div
          key={card.label}
          className="card-glass"
          style={{ padding: '1.25rem' }}
        >
          <div
            style={{
              fontSize: '0.75rem',
              color: 'rgba(255,255,255,0.5)',
              marginBottom: '0.25rem',
            }}
          >
            {card.label}
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: card.color }}>
            {card.value}
          </div>
        </div>
      ))}
    </div>
  );
}

function ProxyImportFeedback({ result }: { result: ImportProxyResult }) {
  const errors = result.errors ?? [];
  const hasErrors = errors.length > 0;
  return (
    <>
      <div
        style={{
          marginTop: '0.75rem',
          padding: '0.5rem 0.75rem',
          borderRadius: '6px',
          fontSize: '0.8rem',
          fontWeight: 600,
          background: hasErrors
            ? 'rgba(245,158,11,0.1)'
            : 'rgba(16,185,129,0.1)',
          color: hasErrors ? '#f59e0b' : '#10b981',
          border: `1px solid ${hasErrors ? 'rgba(245,158,11,0.2)' : 'rgba(16,185,129,0.2)'}`,
        }}
      >
        {hasErrors ? (
          <>
            <AlertTriangle
              size={14}
              style={{ display: 'inline', marginRight: 4 }}
            />
            {result.created} importados, {errors.length} erros
          </>
        ) : (
          <>
            <Check size={14} style={{ display: 'inline', marginRight: 4 }} />
            {result.created} proxies importados!
          </>
        )}
      </div>
      {hasErrors && (
        <div
          style={{
            marginTop: '1rem',
            padding: '0.75rem',
            background: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: '6px',
            maxHeight: '150px',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              color: '#ef4444',
              marginBottom: '0.5rem',
            }}
          >
            Erros encontrados:
          </div>
          {errors.map((err, i) => (
            <div
              key={i}
              style={{
                fontSize: '0.7rem',
                color: 'rgba(255,255,255,0.6)',
                marginBottom: '0.25rem',
              }}
            >
              • {err.url}: {err.error}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function ProxyImportCard({
  bulkText,
  importing,
  importResult,
  onTextChange,
  onImport,
}: {
  bulkText: string;
  importing: boolean;
  importResult: ImportProxyResult | null;
  onTextChange: (val: string) => void;
  onImport: () => void;
}) {
  return (
    <div
      className="card-glass"
      style={{ padding: '1.5rem', marginBottom: '1.5rem' }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          marginBottom: '1rem',
        }}
      >
        <Upload size={18} color="#3b82f6" />
        <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>
          Importar Proxies em Lote
        </h3>
      </div>

      <textarea
        className="form-input"
        placeholder="Cole os proxies aqui (um por linha)&#10;Formato: host:port:user:pass&#10;Exemplo:&#10;proxy.com.br:11000:user:pass&#10;proxy.com.br:11001:user:pass"
        rows={8}
        value={bulkText}
        onChange={(e) => onTextChange(e.target.value)}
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
          onClick={onImport}
          disabled={importing || !bulkText.trim()}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Upload size={16} />
          {importing ? 'Importando...' : 'Importar Proxies'}
        </button>
      </div>

      {importResult && <ProxyImportFeedback result={importResult} />}
    </div>
  );
}
