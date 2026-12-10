'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { parseContactsCsv } from './csv-parser';
import type { ContactGroup } from './contacts-types';

export function ImportCsvModal({
  groups,
  onClose,
  onImported,
}: {
  groups: ContactGroup[];
  onClose: () => void;
  onImported: () => void;
}) {
  const [importGroupId, setImportGroupId] = useState('');
  const [csvFileContent, setCsvFileContent] = useState<string | null>(null);
  const [csvError, setCsvError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCSVChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCsvError('');
    setCsvFileContent(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      if (text) setCsvFileContent(text);
      else setCsvError('Arquivo vazio ou inválido.');
    };
    reader.onerror = () => setCsvError('Erro ao ler arquivo.');
    reader.readAsText(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvFileContent) {
      setCsvError('Por favor, carregue um arquivo CSV.');
      return;
    }
    setIsSubmitting(true);
    try {
      const parsedContacts = parseContactsCsv(csvFileContent);
      if (parsedContacts.length === 0) {
        setCsvError('Nenhum contato válido encontrado.');
        setIsSubmitting(false);
        return;
      }

      const batchSize = 1000;
      const total = parsedContacts.length;
      setImportProgress({ current: 0, total });
      let imported = 0;
      for (let i = 0; i < total; i += batchSize) {
        const batch = parsedContacts.slice(i, i + batchSize);
        const res = await fetch('/api/contacts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contacts: batch,
            groupId: importGroupId || null,
          }),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          throw new Error(d.message || 'Erro ao processar lote.');
        }
        imported += batch.length;
        setImportProgress({ current: imported, total });
      }

      if (fileInputRef.current) fileInputRef.current.value = '';
      onImported();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erro ao conectar com o servidor.';
      setCsvError(message);
    } finally {
      setIsSubmitting(false);
      setImportProgress(null);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <h3 className="modal-title">Importar Contatos via CSV</h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div className="modal-body" style={{ overflowY: 'auto', flex: 1 }}>
            {csvError && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  backgroundColor: 'rgba(239,68,68,0.1)',
                  border: '1px solid rgba(239,68,68,0.2)',
                  color: '#ef4444',
                  padding: '0.75rem',
                  borderRadius: 8,
                  marginBottom: '1rem',
                  fontSize: '0.8125rem',
                }}
              >
                <AlertCircle size={16} />
                <span>{csvError}</span>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Salvar Contatos no Grupo</label>
              <select
                className="input-control"
                value={importGroupId}
                onChange={(e) => setImportGroupId(e.target.value)}
              >
                <option value="">Sem grupo (Contatos Soltos)</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            {importProgress ? (
              <div
                style={{
                  marginTop: '1rem',
                  padding: '1.25rem',
                  background: 'rgba(255,255,255,0.02)',
                  borderRadius: 12,
                  border: '1px solid rgba(255,255,255,0.06)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.8125rem',
                    color: '#9ca3af',
                    marginBottom: '0.5rem',
                  }}
                >
                  <span>Enviando contatos...</span>
                  <strong>
                    {importProgress.current.toLocaleString()} /{' '}
                    {importProgress.total.toLocaleString()} (
                    {Math.round(
                      (importProgress.current / importProgress.total) * 100
                    )}
                    %)
                  </strong>
                </div>
                <div
                  style={{
                    height: 8,
                    background: 'rgba(255,255,255,0.08)',
                    borderRadius: 4,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${(importProgress.current / importProgress.total) * 100}%`,
                      background: '#3b82f6',
                      borderRadius: 4,
                      transition: 'width 0.2s ease-out',
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="form-group">
                <label className="form-label">Selecione o arquivo CSV</label>
                <input
                  type="file"
                  accept=".csv,.txt"
                  ref={fileInputRef}
                  onChange={handleCSVChange}
                  style={{
                    border: '1px dashed var(--border)',
                    padding: '1.5rem',
                    borderRadius: 8,
                    cursor: 'pointer',
                    backgroundColor: 'rgba(255,255,255,0.01)',
                    width: '100%',
                  }}
                  required
                />
                <div
                  style={{
                    marginTop: '0.75rem',
                    fontSize: '0.75rem',
                    color: '#9ca3af',
                    lineHeight: 1.4,
                  }}
                >
                  <p style={{ fontWeight: 600 }}>Formato esperado:</p>
                  <p
                    style={{
                      fontFamily: 'monospace',
                      color: '#3b82f6',
                      marginTop: '0.25rem',
                    }}
                  >
                    Nome Cliente,5511999999999,tag1|tag2
                  </p>
                  <p style={{ marginTop: '0.5rem' }}>
                    Suporta também colunas com cabeçalho (saved name, phone
                    number, group name, etc.)
                  </p>
                </div>
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting || !csvFileContent}
            >
              {isSubmitting ? 'Importando...' : 'Iniciar Importação'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
