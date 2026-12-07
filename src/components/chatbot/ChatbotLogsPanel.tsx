'use client';

import React from 'react';
import { History, MessageSquare } from 'lucide-react';
import type { ChatbotLog } from './chatbot-types';

export function ChatbotLogsPanel({ logs }: { logs: ChatbotLog[] }) {
  return (
    <div
      className="card-glass"
      style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column' }}
    >
      <h3
        style={{
          fontSize: '1.125rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        <History size={18} style={{ color: '#a78bfa' }} />
        Logs de Respostas Recentes
      </h3>

      {logs.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            color: '#6b7280',
            padding: '5rem 1rem',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MessageSquare
            size={32}
            style={{ color: '#6b7280', marginBottom: '1rem' }}
          />
          <p>Nenhuma mensagem respondida pelo chatbot recentemente.</p>
        </div>
      ) : (
        <div
          style={{
            maxHeight: '350px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            paddingRight: '0.25rem',
          }}
        >
          {logs.map((log) => (
            <div
              key={log.id}
              style={{
                padding: '1rem',
                backgroundColor: 'rgba(255, 255, 255, 0.01)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '0.5rem',
                  fontSize: '0.8rem',
                }}
              >
                <strong>{log.phone}</strong>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.7rem',
                      padding: '0.05rem 0.4rem',
                      borderRadius: '10px',
                      backgroundColor: 'rgba(59, 130, 246,0.1)',
                      color:
                        log.source === 'RULE' ? 'var(--primary)' : '#3b82f6',
                      fontWeight: 600,
                    }}
                  >
                    {log.source === 'RULE' ? 'Palavra-chave' : 'IA'}
                  </span>
                  <span style={{ color: '#9ca3af' }}>
                    {new Date(log.createdAt).toLocaleTimeString('pt-BR')}
                  </span>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem',
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ color: '#9ca3af' }}>
                  Recebido:{' '}
                  <span style={{ color: '#fff', fontStyle: 'italic' }}>
                    &quot;{log.messageIn}&quot;
                  </span>
                </div>
                <div style={{ color: 'var(--primary)', fontWeight: 500 }}>
                  Enviado: <span>&quot;{log.messageOut}&quot;</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
