'use client';

import React from 'react';
import { Megaphone, Plus } from 'lucide-react';
import { formatCurrency, type Contact, type Stage } from './crm-types';
import { KanbanCard } from './KanbanCard';
import { type ColumnActionHandlers, UnassignedColumn } from './KanbanColumns';
import {
  KanbanTopScrollbar,
  useKanbanScroll,
  type KanbanScrollTarget,
} from './KanbanTopScrollbar';

export type { KanbanScrollTarget };

function StageColumnHeader({
  stage,
  count,
  colValueSum,
  onQuickAdd,
  onRemarketingStage,
}: {
  stage: Stage;
  count: number;
  colValueSum: number;
  onQuickAdd: () => void;
  onRemarketingStage?: () => void;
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
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          minWidth: 0,
        }}
      >
        <div
          style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: stage.color,
            boxShadow: `0 0 8px ${stage.color}80`,
            flexShrink: 0,
          }}
        />
        <div style={{ minWidth: 0 }}>
          <span
            style={{
              fontWeight: 600,
              fontSize: '0.9rem',
              color: 'white',
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={stage.name}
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

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.35rem',
          flexShrink: 0,
        }}
      >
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
        {onRemarketingStage && count > 0 && (
          <button
            type="button"
            onClick={onRemarketingStage}
            title={`Disparar remarketing para "${stage.name}"`}
            style={{
              background: 'rgba(249, 115, 22, 0.14)',
              border: '1px solid rgba(249, 115, 22, 0.28)',
              color: '#fb923c',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              padding: 4,
              borderRadius: 6,
            }}
          >
            <Megaphone size={13} />
          </button>
        )}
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
  nextStage,
  filteredContacts,
  isOver,
  colRef,
  onQuickAddInStage,
  onRemarketingStage,
  handlers,
}: {
  stage: Stage;
  nextStage: { id: string; name: string } | null;
  filteredContacts: Contact[];
  isOver: boolean;
  colRef?: (el: HTMLDivElement | null) => void;
  onQuickAddInStage: (stageId: string) => void;
  onRemarketingStage?: (stageId: string) => void;
  handlers: ColumnActionHandlers;
}) {
  const colValueSum = filteredContacts.reduce(
    (acc, c) => acc + (Number(c.value) || 0),
    0
  );
  const lowerName = stage.name.toLowerCase();
  const showRemarketingBtn =
    !lowerName.includes('assinou') &&
    !lowerName.includes('ganho') &&
    !lowerName.includes('perdido');

  return (
    <div
      ref={colRef}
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
        onRemarketingStage={
          showRemarketingBtn && onRemarketingStage
            ? () => onRemarketingStage(stage.id)
            : undefined
        }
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
            nextStage={nextStage}
            onDragStart={handlers.onDragStart}
            onDragEnd={handlers.onDragEnd}
            onSelect={handlers.onSelectLead}
            onOpenChat={handlers.onOpenChat}
            onQuickAdvance={handlers.onQuickAdvance}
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
  isSyncing,
  scrollTarget,
  filterContact,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onSelectLead,
  onOpenChat,
  onQuickAddInStage,
  onQuickAdvance,
  onAutoClassify,
  onRemarketingStage,
}: {
  stages: Stage[];
  unassigned: Contact[];
  dragOverStageId: string | null;
  isSyncing?: boolean;
  scrollTarget?: KanbanScrollTarget | null;
  filterContact: (c: Contact) => boolean;
  onDragStart: (e: React.DragEvent, contactId: string) => void;
  onDragEnd: () => void;
  onDragOver: (e: React.DragEvent, stageId: string | null) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, targetStageId: string | null) => void;
  onSelectLead: (contact: Contact, stageId: string | null) => void;
  onOpenChat: (phone: string) => void;
  onQuickAddInStage: (stageId: string) => void;
  onQuickAdvance?: (contactId: string, nextStageId: string) => void;
  onAutoClassify?: () => void;
  onRemarketingStage?: (stageId: string) => void;
}) {
  const handlers: ColumnActionHandlers = {
    onDragStart,
    onDragEnd,
    onDragOver,
    onDragLeave,
    onDrop,
    onSelectLead,
    onOpenChat,
    onQuickAdvance,
  };

  const showUnassigned =
    unassigned.length > 0 || dragOverStageId === 'unassigned';

  const {
    topScrollRef,
    boardRef,
    scrollWidth,
    hasHorizontalOverflow,
    handleTopScroll,
    handleBoardScroll,
    setColumnRef,
  } = useKanbanScroll({
    stageCount: stages.length,
    showUnassigned,
    scrollTarget,
  });

  return (
    <div>
      <KanbanTopScrollbar
        topScrollRef={topScrollRef}
        scrollWidth={scrollWidth}
        visible={hasHorizontalOverflow}
        onScroll={handleTopScroll}
      />

      <div
        ref={boardRef}
        onScroll={handleBoardScroll}
        className="kanban-board-scroll"
        style={{
          display: 'flex',
          gap: '1.15rem',
          overflowX: 'auto',
          paddingBottom: '1.5rem',
          alignItems: 'flex-start',
          minHeight: '68vh',
        }}
      >
        {showUnassigned && (
          <UnassignedColumn
            unassigned={unassigned}
            filtered={unassigned.filter(filterContact)}
            firstStage={
              stages[0] ? { id: stages[0].id, name: stages[0].name } : null
            }
            isOver={dragOverStageId === 'unassigned'}
            isSyncing={isSyncing}
            onAutoClassify={onAutoClassify}
            handlers={handlers}
          />
        )}

        {stages.map((stage, idx) => {
          const candidateNext = stages[idx + 1];
          const nextStage =
            candidateNext &&
            !candidateNext.name.toLowerCase().includes('perdido')
              ? { id: candidateNext.id, name: candidateNext.name }
              : null;
          return (
            <StageColumn
              key={stage.id}
              stage={stage}
              nextStage={nextStage}
              filteredContacts={stage.contacts.filter(filterContact)}
              isOver={dragOverStageId === stage.id}
              colRef={setColumnRef(stage.id)}
              onQuickAddInStage={onQuickAddInStage}
              onRemarketingStage={onRemarketingStage}
              handlers={handlers}
            />
          );
        })}
      </div>
    </div>
  );
}
