'use client';

import React, { useState } from 'react';
import { Columns, Trash2, X } from 'lucide-react';
import type { Stage } from './crm-types';

function NewStageForm({
  onAddStage,
}: {
  onAddStage: (name: string, color: string, order: number) => Promise<boolean>;
}) {
  const [newStageName, setNewStageName] = useState('');
  const [newStageColor, setNewStageColor] = useState('#3b82f6');
  const [newStageOrder, setNewStageOrder] = useState(0);
  const [isSubmittingStage, setIsSubmittingStage] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStageName.trim()) return;
    setIsSubmittingStage(true);
    try {
      const ok = await onAddStage(
        newStageName.trim(),
        newStageColor,
        newStageOrder
      );
      if (ok) {
        setNewStageName('');
        setNewStageColor('#3b82f6');
        setNewStageOrder(0);
      }
    } finally {
      setIsSubmittingStage(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        borderRight: '1px solid var(--border)',
        paddingRight: '1.5rem',
      }}
    >
      <h4 style={{ fontSize: '0.85rem', color: 'var(--primary)', margin: 0 }}>
        Criar Nova Etapa
      </h4>
      <input
        type="text"
        placeholder="Ex: Proposta Enviada"
        className="input-control"
        value={newStageName}
        onChange={(e) => setNewStageName(e.target.value)}
        required
      />
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <input
          type="color"
          value={newStageColor}
          onChange={(e) => setNewStageColor(e.target.value)}
          style={{
            width: '42px',
            height: '38px',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            cursor: 'pointer',
            backgroundColor: 'transparent',
          }}
          title="Cor do Estágio"
        />
        <input
          type="number"
          placeholder="Ordem"
          className="input-control"
          style={{ width: '80px' }}
          value={newStageOrder}
          onChange={(e) =>
            setNewStageOrder(parseInt(e.target.value || '0', 10))
          }
          required
        />
        <button
          type="submit"
          disabled={isSubmittingStage}
          className="btn btn-primary"
          style={{ flex: 1 }}
        >
          Adicionar Coluna
        </button>
      </div>
    </form>
  );
}

function StageListCard({
  stages,
  onDeleteStage,
}: {
  stages: Stage[];
  onDeleteStage: (id: string) => Promise<void>;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        maxHeight: '220px',
        overflowY: 'auto',
      }}
      className="custom-scrollbar"
    >
      <h4 style={{ fontSize: '0.85rem', color: '#9ca3af', margin: 0 }}>
        Etapas Atuais ({stages.length})
      </h4>
      {stages.map((s) => (
        <div
          key={s.id}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.55rem 0.8rem',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            backgroundColor: 'rgba(255,255,255,0.02)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                backgroundColor: s.color,
                boxShadow: `0 0 8px ${s.color}60`,
              }}
            />
            <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>
              {s.name}
            </span>
            <span
              style={{
                fontSize: '0.72rem',
                color: '#9ca3af',
                padding: '0.1rem 0.4rem',
                background: 'rgba(255,255,255,0.05)',
                borderRadius: 10,
              }}
            >
              {s.contacts.length} leads
            </span>
          </div>
          <button
            type="button"
            onClick={() => onDeleteStage(s.id)}
            style={{
              background: 'none',
              border: 'none',
              color: '#ef4444',
              cursor: 'pointer',
              padding: 4,
            }}
            title="Excluir estágio"
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function StageConfigPanel({
  stages,
  isSyncing,
  onAddStage,
  onDeleteStage,
  onApplyStandardFunnel,
  onClose,
}: {
  stages: Stage[];
  isSyncing?: boolean;
  onAddStage: (name: string, color: string, order: number) => Promise<boolean>;
  onDeleteStage: (id: string) => Promise<void>;
  onApplyStandardFunnel?: () => Promise<void>;
  onClose: () => void;
}) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '1.5rem',
        marginBottom: '1.5rem',
        animation: 'fadeIn 0.2s ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
          marginBottom: '1rem',
        }}
      >
        <h3
          style={{
            fontSize: '1rem',
            fontWeight: 600,
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <Columns size={18} color="var(--primary)" />
          Configuração das Colunas do Funil Comercial
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          {onApplyStandardFunnel && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onApplyStandardFunnel}
              className="btn btn-secondary"
              style={{
                fontSize: '0.76rem',
                padding: '0.38rem 0.75rem',
                borderColor: 'rgba(16, 185, 129, 0.35)',
                color: '#34d399',
              }}
            >
              Aplicar Funil Automático (Mensagens → Resposta → Teste →
              Recuperação → Assinatura)
            </button>
          )}
          <X
            size={18}
            style={{ cursor: 'pointer', color: '#9ca3af' }}
            onClick={onClose}
          />
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '1.5rem',
        }}
      >
        <NewStageForm onAddStage={onAddStage} />
        <StageListCard stages={stages} onDeleteStage={onDeleteStage} />
      </div>
    </div>
  );
}
