'use client';

import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import {
  downloadSampleCSV,
  downloadSampleExcel,
} from '@/lib/product-catalog-parser';

export function ImporterHeader() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            background: 'rgba(59, 130, 246, 0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#3b82f6',
            flexShrink: 0,
          }}
        >
          <FileSpreadsheet size={22} />
        </div>
        <div>
          <h4
            style={{
              margin: 0,
              fontSize: '0.95rem',
              fontWeight: 600,
              color: '#f8fafc',
            }}
          >
            Importar Produtos via Planilha (Excel / CSV)
          </h4>
          <p
            style={{
              margin: '0.2rem 0 0',
              fontSize: '0.75rem',
              color: '#94a3b8',
            }}
          >
            Evite cadastrar item por item. Carregue seu arquivo{' '}
            <strong>.xlsx</strong>, <strong>.xls</strong> ou{' '}
            <strong>.csv</strong> de produtos.
          </p>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={downloadSampleExcel}
          className="btn"
          style={{
            background: 'rgba(59, 130, 246, 0.12)',
            color: '#60a5fa',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            fontSize: '0.75rem',
            padding: '0.45rem 0.75rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 500,
          }}
          title="Baixar planilha modelo formatada em Excel"
        >
          <Download size={14} /> Baixar Modelo (.xlsx)
        </button>

        <button
          type="button"
          onClick={downloadSampleCSV}
          className="btn"
          style={{
            background: 'rgba(148, 163, 184, 0.1)',
            color: '#cbd5e1',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            fontSize: '0.75rem',
            padding: '0.45rem 0.75rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 500,
          }}
          title="Baixar modelo em formato CSV (separado por ponto e vírgula)"
        >
          <Download size={14} /> Baixar Modelo (.csv)
        </button>
      </div>
    </div>
  );
}

export function ImportStatusBanner({
  status,
  onClear,
}: {
  status: { success: boolean; message: string };
  onClear: () => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.5rem',
        padding: '0.65rem 0.85rem',
        borderRadius: '8px',
        fontSize: '0.78rem',
        background: status.success
          ? 'rgba(16, 185, 129, 0.12)'
          : 'rgba(239, 68, 68, 0.12)',
        border: `1px solid ${status.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
        color: status.success ? '#4ade80' : '#f87171',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        {status.success ? (
          <CheckCircle2 size={16} />
        ) : (
          <AlertCircle size={16} />
        )}
        <span>{status.message}</span>
      </div>
      <button
        type="button"
        onClick={onClear}
        style={{
          background: 'none',
          border: 'none',
          color: 'inherit',
          cursor: 'pointer',
          opacity: 0.7,
        }}
      >
        <X size={14} />
      </button>
    </div>
  );
}
