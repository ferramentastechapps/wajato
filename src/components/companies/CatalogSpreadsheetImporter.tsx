'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  downloadSampleCSV,
  downloadSampleExcel,
  parseProductSpreadsheet,
} from '@/lib/product-catalog-parser';

export function CatalogSpreadsheetImporter({
  hasExistingProducts,
  onApplyText,
}: {
  hasExistingProducts: boolean;
  onApplyText: (text: string, mode: 'replace' | 'append') => void;
}) {
  const [isImportingFile, setIsImportingFile] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [importStatus, setImportStatus] = useState<{
    success: boolean;
    message: string;
    count?: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSpreadsheetFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImportingFile(true);
    setImportStatus(null);

    try {
      const result = await parseProductSpreadsheet(file);
      onApplyText(
        result.text,
        importMode === 'replace' || !hasExistingProducts ? 'replace' : 'append'
      );
      setImportStatus({
        success: true,
        message: `${result.count} item(ns) importado(s) da planilha com sucesso!`,
        count: result.count,
      });
    } catch (err: any) {
      setImportStatus({
        success: false,
        message: err.message || 'Erro ao processar arquivo de planilha.',
      });
    } finally {
      setIsImportingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      style={{
        background:
          'linear-gradient(145deg, rgba(59, 130, 246, 0.04) 0%, rgba(15, 23, 42, 0.6) 100%)',
        border: '1px solid rgba(59, 130, 246, 0.2)',
        borderRadius: '12px',
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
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

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          paddingTop: '0.75rem',
          borderTop: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <span
            style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 500 }}
          >
            Ação ao importar:
          </span>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.75rem',
              color: '#e2e8f0',
              cursor: 'pointer',
            }}
          >
            <input
              type="radio"
              name="importMode"
              value="replace"
              checked={importMode === 'replace'}
              onChange={() => setImportMode('replace')}
              style={{ accentColor: '#3b82f6' }}
            />
            Substituir catálogo
          </label>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.75rem',
              color: '#e2e8f0',
              cursor: 'pointer',
            }}
          >
            <input
              type="radio"
              name="importMode"
              value="append"
              checked={importMode === 'append'}
              onChange={() => setImportMode('append')}
              style={{ accentColor: '#3b82f6' }}
            />
            Adicionar ao final
          </label>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx, .xls, .csv, .tsv, .txt"
            onChange={handleSpreadsheetFileChange}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            disabled={isImportingFile}
            onClick={() => fileInputRef.current?.click()}
            className="btn btn-primary"
            style={{
              fontSize: '0.8rem',
              padding: '0.5rem 1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              borderRadius: '8px',
              cursor: isImportingFile ? 'wait' : 'pointer',
            }}
          >
            {isImportingFile ? (
              <>
                <RefreshCw
                  size={15}
                  style={{ animation: 'spin 1s linear infinite' }}
                />{' '}
                Processando planilha...
              </>
            ) : (
              <>
                <UploadCloud size={16} /> Subir Planilha de Produtos
              </>
            )}
          </button>
        </div>
      </div>

      {importStatus && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            padding: '0.65rem 0.85rem',
            borderRadius: '8px',
            fontSize: '0.78rem',
            background: importStatus.success
              ? 'rgba(16, 185, 129, 0.12)'
              : 'rgba(239, 68, 68, 0.12)',
            border: `1px solid ${importStatus.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
            color: importStatus.success ? '#4ade80' : '#f87171',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {importStatus.success ? (
              <CheckCircle2 size={16} />
            ) : (
              <AlertCircle size={16} />
            )}
            <span>{importStatus.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportStatus(null)}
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
      )}
    </div>
  );
}
