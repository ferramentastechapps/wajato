'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import { ImportWAStepInstance } from './ImportWAStepInstance';
import { ImportWAStepGroups, ImportWAStepResult } from './ImportWASteps';
import type { ContactGroup, WAGroup, WAInstance } from './contacts-types';

export function ImportWhatsAppModal({
  groups,
  onClose,
  onImported,
}: {
  groups: ContactGroup[];
  onClose: () => void;
  onImported: () => void;
}) {
  const [waStep, setWaStep] = useState<1 | 2 | 3>(1);
  const [waInstances, setWaInstances] = useState<WAInstance[]>([]);
  const [waSelectedInstance, setWaSelectedInstance] = useState('');
  const [waGroups, setWaGroups] = useState<WAGroup[]>([]);
  const [waSelectedGroupJids, setWaSelectedGroupJids] = useState<string[]>([]);
  const [waTargetGroupId, setWaTargetGroupId] = useState('');
  const [waNewGroupName, setWaNewGroupName] = useState('');
  const [waLoading, setWaLoading] = useState(true);
  const [waError, setWaError] = useState('');
  const [waResult, setWaResult] = useState<{
    imported: number;
    updated: number;
    total: number;
  } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/whatsapp/instances');
        const data = await res.json();
        const all: WAInstance[] = Array.isArray(data)
          ? data
          : data.instances || [];
        const connected = all.filter((i) => i.status === 'CONNECTED');
        setWaInstances(connected);
        if (connected.length === 0) {
          setWaError('Nenhuma instância conectada encontrada.');
        }
      } catch {
        setWaError('Erro ao carregar instâncias.');
      } finally {
        setWaLoading(false);
      }
    })();
  }, []);

  const fetchWAGroups = async () => {
    if (!waSelectedInstance) return;
    setWaLoading(true);
    setWaError('');
    setWaGroups([]);
    setWaSelectedGroupJids([]);
    try {
      const res = await fetch(
        `/api/contacts/whatsapp-groups?instanceName=${encodeURIComponent(waSelectedInstance)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao buscar grupos');
      setWaGroups(data.groups || []);
      if ((data.groups || []).length === 0)
        setWaError('Nenhum grupo encontrado.');
      else setWaStep(2);
    } catch (e: unknown) {
      setWaError(e instanceof Error ? e.message : 'Erro ao buscar grupos.');
    } finally {
      setWaLoading(false);
    }
  };

  const handleImportWASubmit = async () => {
    if (waSelectedGroupJids.length === 0) {
      setWaError('Selecione ao menos um grupo.');
      return;
    }
    if (!waTargetGroupId && !waNewGroupName.trim()) {
      setWaError('Selecione ou crie um grupo de destino.');
      return;
    }
    setWaLoading(true);
    setWaError('');
    setWaStep(3);
    try {
      const res = await fetch('/api/contacts/import-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: waSelectedInstance,
          groupJids: waSelectedGroupJids,
          targetGroupId: waTargetGroupId || undefined,
          createGroupName: !waTargetGroupId ? waNewGroupName.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao importar');
      setWaResult({
        imported: data.imported,
        updated: data.updated,
        total: data.total,
      });
      onImported();
    } catch (e: unknown) {
      setWaError(e instanceof Error ? e.message : 'Erro ao importar contatos.');
    } finally {
      setWaLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => !waLoading && onClose()}>
      <div
        className="modal-content"
        style={{ maxWidth: 580, width: '95%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="modal-header"
          style={{ borderBottom: '1px solid rgba(59, 130, 246,0.2)' }}
        >
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'rgba(59, 130, 246,0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Smartphone size={18} color="#3b82f6" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>
                Importar do WhatsApp
              </h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#6b7280' }}>
                {waStep === 1 && 'Passo 1 de 3 — Selecionar instância'}
                {waStep === 2 && 'Passo 2 de 3 — Selecionar grupos'}
                {waStep === 3 && 'Passo 3 de 3 — Importação'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn btn-secondary"
            style={{ padding: '0.25rem', minWidth: 0 }}
            disabled={waLoading}
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 3,
            marginBottom: '1.5rem',
            marginTop: '0.25rem',
          }}
        >
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              style={{
                flex: 1,
                height: 3,
                background: waStep >= s ? '#3b82f6' : 'rgba(255,255,255,0.1)',
                borderRadius: 2,
                transition: 'background 0.3s',
              }}
            />
          ))}
        </div>

        <div style={{ padding: '0 1.5rem', overflowY: 'auto', flex: 1, minHeight: 0 }}>
          {waError && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.75rem 1rem',
                background: 'rgba(239,68,68,0.08)',
                border: '1px solid rgba(239,68,68,0.2)',
                borderRadius: 8,
                marginBottom: '1rem',
                color: '#fca5a5',
                fontSize: '0.85rem',
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              {waError}
            </div>
          )}

          {waStep === 1 && (
            <ImportWAStepInstance
              waLoading={waLoading}
              waInstances={waInstances}
              waSelectedInstance={waSelectedInstance}
              waError={waError}
              onSelectInstance={(name) => {
                setWaSelectedInstance(name);
                setWaError('');
              }}
            />
          )}

          {waStep === 2 && (
            <ImportWAStepGroups
              waLoading={waLoading}
              waGroups={waGroups}
              waSelectedGroupJids={waSelectedGroupJids}
              groups={groups}
              waTargetGroupId={waTargetGroupId}
              waNewGroupName={waNewGroupName}
              onToggleAll={() =>
                setWaSelectedGroupJids(
                  waSelectedGroupJids.length === waGroups.length
                    ? []
                    : waGroups.map((g) => g.id)
                )
              }
              onToggleGroup={(jid) =>
                setWaSelectedGroupJids((prev) =>
                  prev.includes(jid)
                    ? prev.filter((j) => j !== jid)
                    : [...prev, jid]
                )
              }
              onTargetGroupChange={(id) => {
                setWaTargetGroupId(id);
                setWaNewGroupName('');
                setWaError('');
              }}
              onNewGroupNameChange={(name) => {
                setWaNewGroupName(name);
                setWaError('');
              }}
            />
          )}

          {waStep === 3 && (
            <ImportWAStepResult waLoading={waLoading} waResult={waResult} />
          )}
        </div>

        <div className="modal-footer" style={{ marginTop: '1.5rem' }}>
          {waStep === 1 && (
            <>
              <button
                className="btn btn-secondary"
                onClick={onClose}
                disabled={waLoading}
              >
                Cancelar
              </button>
              <button
                id="wa-btn-next-step1"
                className="btn btn-primary"
                onClick={fetchWAGroups}
                disabled={!waSelectedInstance || waLoading}
                style={{ background: '#3b82f6', borderColor: '#3b82f6' }}
              >
                {waLoading ? (
                  <RefreshCw
                    size={15}
                    style={{ animation: 'spin 1s linear infinite' }}
                  />
                ) : (
                  <Download size={15} />
                )}
                Buscar Grupos
              </button>
            </>
          )}
          {waStep === 2 && !waLoading && (
            <>
              <button
                className="btn btn-secondary"
                onClick={() => setWaStep(1)}
              >
                ← Voltar
              </button>
              <button
                id="wa-btn-import"
                className="btn btn-primary"
                onClick={handleImportWASubmit}
                disabled={
                  waSelectedGroupJids.length === 0 ||
                  (!waTargetGroupId && !waNewGroupName.trim())
                }
                style={{ background: '#3b82f6', borderColor: '#3b82f6' }}
              >
                <Smartphone size={15} />
                Importar{' '}
                {waSelectedGroupJids.length > 0
                  ? `(${waSelectedGroupJids.length} grupo${waSelectedGroupJids.length > 1 ? 's' : ''})`
                  : ''}
              </button>
            </>
          )}
          {waStep === 3 && !waLoading && (
            <button
              className="btn btn-primary"
              onClick={onClose}
              style={{
                background: '#3b82f6',
                borderColor: '#3b82f6',
                width: '100%',
              }}
            >
              <Check size={15} /> {waResult ? 'Ver Contatos' : 'Fechar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
