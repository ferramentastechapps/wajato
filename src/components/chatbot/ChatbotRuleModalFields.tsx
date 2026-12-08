'use client';

import React from 'react';
import type { ChatbotRule } from './chatbot-types';

export interface RuleFormState {
  trigger: string;
  matchType: ChatbotRule['matchType'];
  response: string;
  imageUrl: string;
  isActive: boolean;
  priority: number;
  category: string;
  action: NonNullable<ChatbotRule['action']>;
  autoTags: string[];
}

const EMPTY_RULE_FORM: RuleFormState = {
  trigger: '',
  matchType: 'EXACT',
  response: '',
  imageUrl: '',
  isActive: true,
  priority: 0,
  category: '',
  action: 'REPLY',
  autoTags: [],
};

export function createRuleFormState(rule: ChatbotRule | null): RuleFormState {
  if (!rule) return { ...EMPTY_RULE_FORM };
  return {
    trigger: rule.trigger,
    matchType: rule.matchType,
    response: rule.response,
    imageUrl: rule.imageUrl ?? '',
    isActive: rule.isActive,
    priority: rule.priority ?? 0,
    category: rule.category ?? '',
    action: rule.action ?? 'REPLY',
    autoTags: rule.autoTags ?? [],
  };
}

export function RulePriorityCategoryFields({
  priority,
  category,
  onPriorityChange,
  onCategoryChange,
}: {
  priority: number;
  category: string;
  onPriorityChange: (val: number) => void;
  onCategoryChange: (val: string) => void;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
          Prioridade{' '}
          <span style={{ color: '#6b7280' }}>(menor = primeiro)</span>
        </label>
        <input
          type="number"
          min={0}
          max={999}
          value={priority}
          onChange={(e) => onPriorityChange(Number(e.target.value))}
          className="form-control"
          style={{ fontSize: '0.85rem' }}
        />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
          Categoria <span style={{ color: '#6b7280' }}>(opcional)</span>
        </label>
        <select
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="form-control"
          style={{ fontSize: '0.85rem' }}
        >
          <option value="">Sem categoria</option>
          <option value="vendas">Vendas</option>
          <option value="suporte">Suporte</option>
          <option value="horário">Horário</option>
          <option value="produto">Produto</option>
          <option value="pagamento">Pagamento</option>
          <option value="faq">FAQ</option>
          <option value="outros">Outros</option>
        </select>
      </div>
    </div>
  );
}

export function RuleResponseFields({
  action,
  response,
  imageUrl,
  onResponseChange,
  onImageUrlChange,
}: {
  action: RuleFormState['action'];
  response: string;
  imageUrl: string;
  onResponseChange: (val: string) => void;
  onImageUrlChange: (val: string) => void;
}) {
  if (action === 'TAG_ONLY') return null;

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
          Mensagem de Resposta:
          {action === 'OPTOUT_AND_REPLY' && (
            <span style={{ color: '#f87171', marginLeft: '0.4rem' }}>
              (confirmação de opt-out)
            </span>
          )}
        </label>
        <textarea
          value={response}
          onChange={(e) => onResponseChange(e.target.value)}
          className="form-control"
          style={{ minHeight: '90px', fontSize: '0.85rem', resize: 'vertical' }}
          placeholder="Digite o texto que será enviado automaticamente."
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
          URL da Imagem Opcional:
        </label>
        <input
          type="text"
          value={imageUrl}
          onChange={(e) => onImageUrlChange(e.target.value)}
          className="form-control"
          style={{ fontSize: '0.85rem' }}
          placeholder="https://exemplo.com/imagem.png"
        />
      </div>
    </>
  );
}
