'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import { formatCurrency, type Contact, type Stage } from './crm-types';
import { KanbanCard } from './KanbanCard';
import { type ColumnActionHandlers, UnassignedColumn } from './KanbanColumns';

function StageColumnHeader({
  stage,
  count,
  colValueSum,
  onQuickAdd,
}: {
  stage: Stage;
  count: number;
  colValueSum: number;
  onQuickAdd: () => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: '0.85rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <div
          style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: stage.color,
            boxShadow: `0 0 8px ${stage.color}80`,
          }}
        />
        <div>
          <span
            style={{
              fontWeight: 600,
              fontSize: '0.92rem',
              color: 'white',
              display: 'block',
            }}
          >
            {stage.name}
          </span>
          <span
            style={{
              fontSize: '0.72rem',
              color: stage.color,
              fontWeight: 600,
            }}
          >
            {formatCurrency(colValueSum)}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <span
          style={{
            fontSize: '0.72rem',
            padding: '0.15rem 0.5rem',
            backgroundColor: `${stage.color}20`,
            borderRadius: '12px',
            color: stage.color,
            fontWeight: 700,
          }}
        >
          {count}
        </span>
        <button
          type="button"
          onClick={onQuickAdd}
          title={`Adicionar lead em ${stage.name}`}
          style={{
            background: 'none',
            border: 'none',
            color: '#9ca3af',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            padding: 2,
            borderRadius: 4,
          }}
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}

function StageColumn({
  stage,
  filteredContacts,
  isOver,
  onQuickAddInStage,
  handlers,
}: {
  stage: Stage;
  filteredContacts: Contact[];
  isOver: boolean;
  onQuickAddInStage: (stageId: string) => void;
  handlers: ColumnActionHandlers;
}) {
  const colValueSum = filteredContacts.reduce(
    (acc, c) => acc + (Number(c.value) || 0),
    0
  );

  return (
    <div
      onDragOver={(e) => handlers.onDragOver(e, stage.id)}
      onDragLeave={handlers.onDragLeave}
      onDrop={(e) => handlers.onDrop(e, stage.id)}
      className="kanban-col custom-scrollbar"
      style={{
        flexShrink: 0,
        width: '310px',
        backgroundColor: isOver ? `${stage.color}10` : 'rgba(255,255,255,0.02)',
        border: isOver
          ? `2px solid ${stage.color}`
          : '1px solid rgba(255,255,255,0.06)',
        borderRadius: '14px',
        padding: '1rem',
        maxHeight: '75vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: isOver ? `0 0 20px ${stage.color}25` : 'none',
      }}
    >
      <StageColumnHeader
        stage={stage}
        count={filteredContacts.length}
        colValueSum={colValueSum}
        onQuickAdd={() => onQuickAddInStage(stage.id)}
      />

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
        {filteredContacts.map((contact) => (
          <KanbanCard
            key={contact.id}
            contact={contact}
            stageId={stage.id}
            stageColor={stage.color}
            onDragStart={handlers.onDragStart}
            onDragEnd={handlers.onDragEnd}
            onSelect={handlers.onSelectLead}
            onOpenChat={handlers.onOpenChat}
          />
        ))}
        {filteredContacts.length === 0 && (
          <div
            style={{
              textAlign: 'center',
              color: '#4b5563',
              fontSize: '0.76rem',
              padding: '3rem 1rem',
              border: '1px dashed rgba(255,255,255,0.04)',
              borderRadius: '10px',
            }}
          >
            Arraste contatos para esta etapa.
          </div>
        )}
      </div>
    </div>
  );
}

export function KanbanBoard({
  stages,
  unassigned,
  dragOverStageId,
  filterContact,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onSelectLead,
  onOpenChat,
  onQuickAddInStage,
}: {
  stages: Stage[];
  unassigned: Contact[];
  dragOverStageId: string | null;
  filterContact: (c: Contact) => boolean;
  onDragStart: (e: React.DragEvent, contactId: string) => void;
  onDragEnd: () => void;
  onDragOver: (e: React.DragEvent, stageId: string | null) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, targetStageId: string | null) => void;
  onSelectLead: (contact: Contact, stageId: string | null) => void;
  onOpenChat: (phone: string) => void;
  onQuickAddInStage: (stageId: string) => void;
}) {
  const handlers: ColumnActionHandlers = {
    onDragStart,
    onDragEnd,
    onDragOver,
    onDragLeave,
    onDrop,
    onSelectLead,
    onOpenChat,
  };

  return (
    <div
      className="custom-scrollbar"
      style={{
        display: 'flex',
        gap: '1.25rem',
        overflowX: 'auto',
        paddingBottom: '1.5rem',
        alignItems: 'flex-start',
        minHeight: '68vh',
      }}
    >
      <UnassignedColumn
        unassigned={unassigned}
        filtered={unassigned.filter(filterContact)}
        isOver={dragOverStageId === 'unassigned'}
        handlers={handlers}
      />

      {stages.map((stage) => (
        <StageColumn
          key={stage.id}
          stage={stage}
          filteredContacts={stage.contacts.filter(filterContact)}
          isOver={dragOverStageId === stage.id}
          onQuickAddInStage={onQuickAddInStage}
          handlers={handlers}
        />
      ))}
    </div>
  );
}
