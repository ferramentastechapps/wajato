'use client';

import React from 'react';
import { Bot, MessageSquare, Plus } from 'lucide-react';
import type { ChatbotRule } from './chatbot-types';
import { ChatbotRuleRow } from './ChatbotRuleRow';

export function ChatbotRulesTable({
  rules,
  onNewRule,
  onEditRule,
  onDeleteRule,
  onToggleRuleActive,
}: {
  rules: ChatbotRule[];
  onNewRule: () => void;
  onEditRule: (rule: ChatbotRule) => void;
  onDeleteRule: (id: string) => void;
  onToggleRuleActive: (rule: ChatbotRule) => void;
}) {
  return (
    <div className="card-glass" style={{ padding: '1.75rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
        }}
      >
        <h3
          style={{
            fontSize: '1.125rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            margin: 0,
          }}
        >
          <MessageSquare size={18} style={{ color: 'var(--primary)' }} />
          Regras de Auto-Resposta
        </h3>
        <button
          onClick={onNewRule}
          className="btn btn-primary"
          style={{ padding: '0.5rem 1rem' }}
        >
          <Plus size={16} />
          Nova Regra
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          gap: '0.75rem',
          flexWrap: 'wrap',
          marginBottom: '1.25rem',
          padding: '0.75rem',
          backgroundColor: 'rgba(255,255,255,0.02)',
          borderRadius: '10px',
          border: '1px solid var(--border)',
        }}
      >
        {[
          {
            action: 'REPLY',
            color: 'rgba(59, 130, 246,0.15)',
            text: '#3b82f6',
            label: 'Responder',
          },
          {
            action: 'TAG_AND_REPLY',
            color: 'rgba(59, 130, 246,0.15)',
            text: '#60a5fa',
            label: 'Tag + Resposta',
          },
          {
            action: 'OPTOUT_AND_REPLY',
            color: 'rgba(239,68,68,0.15)',
            text: '#f87171',
            label: 'Opt-out + Resposta',
          },
          {
            action: 'TAG_ONLY',
            color: 'rgba(167,139,250,0.15)',
            text: '#c084fc',
            label: 'Só Etiqueta',
          },
        ].map((a) => (
          <span
            key={a.action}
            style={{
              fontSize: '0.7rem',
              padding: '0.2rem 0.6rem',
              borderRadius: '20px',
              backgroundColor: a.color,
              color: a.text,
              fontWeight: 600,
            }}
          >
            {a.label}
          </span>
        ))}
        <span
          style={{
            fontSize: '0.7rem',
            color: '#6b7280',
            marginLeft: 'auto',
            alignSelf: 'center',
          }}
        >
          Regras são executadas em ordem de prioridade (↑ menor = primeiro)
        </span>
      </div>

      {rules.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            color: '#6b7280',
            padding: '4rem 1rem',
          }}
        >
          <Bot size={36} style={{ color: '#6b7280', marginBottom: '1rem' }} />
          <p>
            Nenhuma regra cadastrada. Crie uma nova regra de palavra-chave para
            responder mensagens específicas.
          </p>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table
            className="table"
            style={{
              width: '100%',
              textAlign: 'left',
              borderCollapse: 'collapse',
            }}
          >
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th
                  style={{
                    padding: '0.75rem 0.5rem',
                    fontSize: '0.8rem',
                    color: '#9ca3af',
                    width: '40px',
                  }}
                >
                  #
                </th>
                <th
                  style={{
                    padding: '0.75rem 1rem',
                    fontSize: '0.8rem',
                    color: '#9ca3af',
                  }}
                >
                  Gatilho
                </th>
                <th
                  style={{
                    padding: '0.75rem 0.5rem',
                    fontSize: '0.8rem',
                    color: '#9ca3af',
                  }}
                >
                  Tipo
                </th>
                <th
                  style={{
                    padding: '0.75rem 0.5rem',
                    fontSize: '0.8rem',
                    color: '#9ca3af',
                  }}
                >
                  Ação
                </th>
                <th
                  style={{
                    padding: '0.75rem 1rem',
                    fontSize: '0.8rem',
                    color: '#9ca3af',
                  }}
                >
                  Resposta / Tags
                </th>
                <th
                  style={{
                    padding: '0.75rem 0.5rem',
                    fontSize: '0.8rem',
                    color: '#9ca3af',
                  }}
                >
                  Categoria
                </th>
                <th
                  style={{
                    padding: '0.75rem 0.5rem',
                    fontSize: '0.8rem',
                    color: '#9ca3af',
                  }}
                >
                  Status
                </th>
                <th
                  style={{
                    padding: '0.75rem 1rem',
                    fontSize: '0.8rem',
                    color: '#9ca3af',
                    textAlign: 'right',
                  }}
                >
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <ChatbotRuleRow
                  key={rule.id}
                  rule={rule}
                  onEdit={onEditRule}
                  onDelete={onDeleteRule}
                  onToggleActive={onToggleRuleActive}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
