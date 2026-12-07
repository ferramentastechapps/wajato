'use client';

import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { Stage } from './crm-types';
import type { QuickAddLeadPayload } from './useCrmData';

export function NewLeadModal({
  stages,
  initialStageId,
  onClose,
  onCreate,
}: {
  stages: Stage[];
  initialStageId: string | null;
  onClose: () => void;
  onCreate: (payload: QuickAddLeadPayload) => Promise<boolean>;
}) {
  const [stageId, setStageId] = useState<string | null>(initialStageId);
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadValue, setNewLeadValue] = useState<number | ''>('');
  const [newLeadTags, setNewLeadTags] = useState('');
  const [newLeadNotes, setNewLeadNotes] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadPhone.trim()) return;

    const tagsArray = newLeadTags
      ? newLeadTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const ok = await onCreate({
      name: newLeadName.trim() || null,
      phone: newLeadPhone.trim(),
      value: newLeadValue === '' ? 0 : Number(newLeadValue),
      tags: tagsArray,
      notes: newLeadNotes.trim() || null,
      stageId,
    });
    if (ok) onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: 'blur(3px)',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        className="card-glass"
        style={{
          width: '100%',
          maxWidth: '480px',
          padding: '1.75rem',
          animation: 'fadeIn 0.2s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.25rem',
          }}
        >
          <h3
            style={{
              fontSize: '1.1rem',
              fontWeight: 600,
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <Sparkles size={18} color="#3b82f6" />
            Cadastrar Nova Oportunidade
          </h3>
          <X
            size={18}
            style={{ cursor: 'pointer', color: '#9ca3af' }}
            onClick={onClose}
          />
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.78rem',
                color: '#9ca3af',
                marginBottom: '0.35rem',
              }}
            >
              Etapa de Entrada no Funil
            </label>
            <select
              className="input-control"
              style={{ width: '100%' }}
              value={stageId || ''}
              onChange={(e) => setStageId(e.target.value || null)}
            >
              <option value="">📥 Sem Estágio (Inbox)</option>
              {stages.map((st) => (
                <option key={st.id} value={st.id}>
                  ● {st.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.78rem',
                color: '#9ca3af',
                marginBottom: '0.35rem',
              }}
            >
              Telefone / WhatsApp *
            </label>
            <input
              type="text"
              placeholder="Ex: 5516982099178"
              className="input-control"
              style={{ width: '100%', fontFamily: 'monospace' }}
              value={newLeadPhone}
              onChange={(e) => setNewLeadPhone(e.target.value)}
              required
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.78rem',
                color: '#9ca3af',
                marginBottom: '0.35rem',
              }}
            >
              Nome do Lead
            </label>
            <input
              type="text"
              placeholder="Ex: João da Silva"
              className="input-control"
              style={{ width: '100%' }}
              value={newLeadName}
              onChange={(e) => setNewLeadName(e.target.value)}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.78rem',
                color: '#9ca3af',
                marginBottom: '0.35rem',
              }}
            >
              Valor da Oportunidade (R$)
            </label>
            <input
              type="number"
              step="any"
              placeholder="Ex: 1500"
              className="input-control"
              style={{ width: '100%' }}
              value={newLeadValue}
              onChange={(e) =>
                setNewLeadValue(
                  e.target.value === '' ? '' : parseFloat(e.target.value)
                )
              }
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.78rem',
                color: '#9ca3af',
                marginBottom: '0.35rem',
              }}
            >
              Tags (separadas por vírgula)
            </label>
            <input
              type="text"
              placeholder="ex: quente, decisor, campanha-agosto"
              className="input-control"
              style={{ width: '100%' }}
              value={newLeadTags}
              onChange={(e) => setNewLeadTags(e.target.value)}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.78rem',
                color: '#9ca3af',
                marginBottom: '0.35rem',
              }}
            >
              Anotação Inicial
            </label>
            <textarea
              placeholder="Observações sobre a demanda ou interesse do cliente..."
              className="input-control"
              style={{ width: '100%', minHeight: '65px' }}
              value={newLeadNotes}
              onChange={(e) => setNewLeadNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flex: 1 }}
            >
              Cadastrar no Funil
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
