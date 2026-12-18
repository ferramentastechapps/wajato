'use client';

import React from 'react';
import { Inbox, RefreshCw } from 'lucide-react';
import type { Contact } from './crm-types';
import { KanbanCard } from './KanbanCard';

export interface ColumnActionHandlers {
  onDragStart: (e: React.DragEvent, contactId: string) => void;
  onDragEnd: () => void;
  onDragOver: (e: React.DragEvent, stageId: string | null) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, targetStageId: string | null) => void;
  onSelectLead: (contact: Contact, stageId: string | null) => void;
  onOpenChat: (phone: string) => void;
  onQuickAdvance?: (contactId: string, nextStageId: string) => void;
}

export function UnassignedColumn({
  unassigned,
  filtered,
  firstStage,
  isOver,
  isSyncing,
  onAutoClassify,
  handlers,
}: {
  unassigned: Contact[];
  filtered: Contact[];
  firstStage?: { id: string; name: string } | null;
  isOver: boolean;
  isSyncing?: boolean;
  onAutoClassify?: () => void;
  handlers: ColumnActionHandlers;
}) {
  return (
    <div
      onDragOver={(e) => handlers.onDragOver(e, 'unassigned')}
      onDragLeave={handlers.onDragLeave}
      onDrop={(e) => handlers.onDrop(e, null)}
      className="kanban-col custom-scrollbar"
      style={{
        flexShrink: 0,
        width: '300px',
        backgroundColor: isOver
          ? 'rgba(255,255,255,0.06)'
          : 'rgba(255,255,255,0.015)',
        border: isOver
          ? '2px dashed #9ca3af'
          : '1px dashed rgba(255,255,255,0.12)',
        borderRadius: '14px',
        padding: '1rem',
        maxHeight: '75vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: isOver ? '0 0 15px rgba(255,255,255,0.08)' : 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.85rem',
          gap: '0.4rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Inbox size={16} color="#9ca3af" />
          <span
            style={{ fontWeight: 600, fontSize: '0.9rem', color: '#e2e8f0' }}
          >
            Sem Estágio
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          {onAutoClassify && unassigned.length > 0 && (
            <button
              type="button"
              onClick={onAutoClassify}
              disabled={isSyncing}
              title="Classificar automaticamente nas fases do funil"
              style={{
                background: 'rgba(59, 130, 246, 0.14)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                color: '#93c5fd',
                fontSize: '0.68rem',
                fontWeight: 600,
                padding: '0.18rem 0.48rem',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              <RefreshCw
                size={11}
                style={{
                  animation: isSyncing ? 'spin 1s linear infinite' : 'none',
                }}
              />
              Classificar
            </button>
          )}
          <span
            style={{
              fontSize: '0.72rem',
              padding: '0.15rem 0.5rem',
              backgroundColor: 'rgba(255,255,255,0.06)',
              borderRadius: '12px',
              color: '#9ca3af',
              fontWeight: 600,
            }}
          >
            {filtered.length}
          </span>
        </div>
      </div>

      <div
        className="custom-scrollbar"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          overflowY: 'auto',
          flex: 1,
          minHeight: '120px',
        }}
      >
        {filtered.map((contact) => (
          <KanbanCard
            key={contact.id}
            contact={contact}
            stageId={null}
            stageColor="#6b7280"
            nextStage={firstStage}
            onDragStart={handlers.onDragStart}
            onDragEnd={handlers.onDragEnd}
            onSelect={handlers.onSelectLead}
            onOpenChat={handlers.onOpenChat}
            onQuickAdvance={handlers.onQuickAdvance}
          />
        ))}
        {filtered.length === 0 && (
          <div
            style={{
              textAlign: 'center',
              color: '#4b5563',
              fontSize: '0.76rem',
              padding: '2.5rem 0.5rem',
              border: '1px dashed rgba(255,255,255,0.04)',
              borderRadius: '8px',
            }}
          >
            {unassigned.length > 0
              ? 'Nenhum lead com o filtro atual.'
              : 'Arraste um contato aqui para retirá-lo do funil.'}
          </div>
        )}
      </div>
    </div>
  );
}
