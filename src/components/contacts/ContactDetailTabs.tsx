'use client';

import React from 'react';
import { Check, MessageSquare, StickyNote } from 'lucide-react';
import { timeAgo, type ContactLogItem } from './contacts-types';

export function ContactHistoryTab({
  history,
}: {
  history: ContactLogItem[] | null;
}) {
  return (
    <div
      className="modal-body"
      style={{ maxHeight: '60vh', overflowY: 'auto' }}
    >
      {history === null ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
          <div
            style={{
              width: 28,
              height: 28,
              border: '3px solid rgba(59, 130, 246,0.1)',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          Carregando histórico...
        </div>
      ) : history.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
          <MessageSquare
            size={32}
            style={{ marginBottom: '1rem', opacity: 0.4, strokeWidth: 1.5 }}
          />
          <p style={{ fontWeight: 500 }}>Nenhuma mensagem enviada</p>
          <p style={{ fontSize: '0.8rem', marginTop: '0.5rem' }}>
            Este contato ainda não recebeu mensagens de campanha.
          </p>
        </div>
      ) : (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
        >
          {history.map((log) => {
            const statusColor =
              log.status === 'READ'
                ? '#22c55e'
                : log.status === 'DELIVERED'
                  ? '#3b82f6'
                  : log.status === 'SENT'
                    ? '#6b7280'
                    : '#ef4444';
            return (
              <div
                key={log.id}
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1rem',
                }}
              >
                <div>
                  <p style={{ fontWeight: 500, fontSize: '0.875rem' }}>
                    {log.campaign?.name || 'Campanha'}
                  </p>
                  {log.sentAt && (
                    <p
                      style={{
                        fontSize: '0.75rem',
                        color: '#6b7280',
                        marginTop: '0.2rem',
                      }}
                    >
                      {timeAgo(log.sentAt)}
                    </p>
                  )}
                </div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    color: statusColor,
                    background: `${statusColor}15`,
                    padding: '0.2rem 0.6rem',
                    borderRadius: 999,
                    flexShrink: 0,
                  }}
                >
                  {log.status}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ContactNotesTab({
  notes,
  savingNotes,
  onNotesChange,
  onSave,
  onClose,
}: {
  notes: string;
  savingNotes: boolean;
  onNotesChange: (v: string) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-body">
      <div className="form-group">
        <label
          className="form-label"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <StickyNote size={14} /> Anotações sobre este contato
        </label>
        <textarea
          className="input-control"
          rows={8}
          placeholder="Ex: Cliente interessado em produto X, prefere contato pela manhã, lembrar de enviar proposta em outubro..."
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          style={{ resize: 'vertical', lineHeight: 1.6 }}
        />
        <p
          style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.5rem' }}
        >
          As notas são privadas e só visíveis aqui. Use para lembretes,
          preferências e histórico de conversas.
        </p>
      </div>
      <div
        style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}
      >
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Fechar
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onSave}
          disabled={savingNotes}
        >
          {savingNotes ? (
            'Salvando...'
          ) : (
            <>
              <Check size={14} /> Salvar Notas
            </>
          )}
        </button>
      </div>
    </div>
  );
}
