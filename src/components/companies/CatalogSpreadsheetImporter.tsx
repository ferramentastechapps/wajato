'use client';

import React, { useRef, useState } from 'react';
import { RefreshCw, UploadCloud } from 'lucide-react';
import { parseProductSpreadsheet } from '@/lib/product-catalog-parser';
import { ImporterHeader, ImportStatusBanner } from './CatalogImporterParts';

function ImportControlsBar({
  importMode,
  isImportingFile,
  fileInputRef,
  onModeChange,
  onFileChange,
}: {
  importMode: 'replace' | 'append';
  isImportingFile: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onModeChange: (mode: 'replace' | 'append') => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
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
        {(['replace', 'append'] as const).map((mode) => (
          <label
            key={mode}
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
              value={mode}
              checked={importMode === mode}
              onChange={() => onModeChange(mode)}
              style={{ accentColor: '#3b82f6' }}
            />
            {mode === 'replace' ? 'Substituir catálogo' : 'Adicionar ao final'}
          </label>
        ))}
      </div>

      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx, .xls, .csv, .tsv, .txt"
          onChange={onFileChange}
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
  );
}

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
    } catch (err: unknown) {
      setImportStatus({
        success: false,
        message:
          err instanceof Error
            ? err.message
            : 'Erro ao processar arquivo de planilha.',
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
      <ImporterHeader />
      <ImportControlsBar
        importMode={importMode}
        isImportingFile={isImportingFile}
        fileInputRef={fileInputRef}
        onModeChange={setImportMode}
        onFileChange={handleSpreadsheetFileChange}
      />
      {importStatus && (
        <ImportStatusBanner
          status={importStatus}
          onClear={() => setImportStatus(null)}
        />
      )}
    </div>
  );
}
