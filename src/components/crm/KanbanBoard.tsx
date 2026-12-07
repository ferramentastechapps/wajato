'use client';

import React from 'react';
import { Inbox, Plus } from 'lucide-react';
import { formatCurrency, type Contact, type Stage } from './crm-types';
import { KanbanCard } from './KanbanCard';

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
  const filteredUnassigned = unassigned.filter(filterContact);
  const isOverUnassigned = dragOverStageId === 'unassigned';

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
      <div
        onDragOver={(e) => onDragOver(e, 'unassigned')}
        onDragLeave={onDragLeave}
        onDrop={(e) => onDrop(e, null)}
        className="kanban-col custom-scrollbar"
        style={{
          flexShrink: 0,
          width: '300px',
          backgroundColor: isOverUnassigned
            ? 'rgba(255,255,255,0.06)'
            : 'rgba(255,255,255,0.015)',
          border: isOverUnassigned
            ? '2px dashed #9ca3af'
            : '1px dashed rgba(255,255,255,0.12)',
          borderRadius: '14px',
          padding: '1rem',
          maxHeight: '75vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: isOverUnassigned
            ? '0 0 15px rgba(255,255,255,0.08)'
            : 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.85rem',
          }}
        >
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}
          >
            <Inbox size={16} color="#9ca3af" />
            <span
              style={{ fontWeight: 600, fontSize: '0.9rem', color: '#e2e8f0' }}
            >
              Sem Estágio
            </span>
          </div>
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
            {filteredUnassigned.length}
          </span>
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
          {filteredUnassigned.map((contact) => (
            <KanbanCard
              key={contact.id}
              contact={contact}
              stageId={null}
              stageColor="#6b7280"
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onSelect={onSelectLead}
              onOpenChat={onOpenChat}
            />
          ))}
          {filteredUnassigned.length === 0 && (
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

      {stages.map((stage) => {
        const filteredContacts = stage.contacts.filter(filterContact);
        const colValueSum = filteredContacts.reduce(
          (acc, c) => acc + (Number(c.value) || 0),
          0
        );
        const isOverThis = dragOverStageId === stage.id;

        return (
          <div
            key={stage.id}
            onDragOver={(e) => onDragOver(e, stage.id)}
            onDragLeave={onDragLeave}
            onDrop={(e) => onDrop(e, stage.id)}
            className="kanban-col custom-scrollbar"
            style={{
              flexShrink: 0,
              width: '310px',
              backgroundColor: isOverThis
                ? `${stage.color}10`
                : 'rgba(255,255,255,0.02)',
              border: isOverThis
                ? `2px solid ${stage.color}`
                : '1px solid rgba(255,255,255,0.06)',
              borderRadius: '14px',
              padding: '1rem',
              maxHeight: '75vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: isOverThis ? `0 0 20px ${stage.color}25` : 'none',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                marginBottom: '0.85rem',
              }}
            >
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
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

              <div
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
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
                  {filteredContacts.length}
                </span>
                <button
                  type="button"
                  onClick={() => onQuickAddInStage(stage.id)}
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
                  onDragStart={onDragStart}
                  onDragEnd={onDragEnd}
                  onSelect={onSelectLead}
                  onOpenChat={onOpenChat}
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
      })}
    </div>
  );
}
