'use client';

import React, { useState } from 'react';
import { AlertCircle, Save, X } from 'lucide-react';
import { logger } from '@/lib/logger';
import type { ChatbotRule } from './chatbot-types';
import { RuleMatchAndActionFields } from './RuleMatchAndActionFields';

interface RuleFormState {
  trigger: string;
  matchType: 'EXACT' | 'CONTAINS' | 'STARTS_WITH' | 'REGEX';
  response: string;
  imageUrl: string;
  isActive: boolean;
  priority: number;
  category: string;
  action: 'REPLY' | 'TAG_AND_REPLY' | 'OPTOUT_AND_REPLY' | 'TAG_ONLY';
  autoTags: string[];
}

function createRuleFormState(rule: ChatbotRule | null): RuleFormState {
  return {
    trigger: rule?.trigger || '',
    matchType: rule?.matchType || 'EXACT',
    response: rule?.response || '',
    imageUrl: rule?.imageUrl || '',
    isActive: rule ? rule.isActive : true,
    priority: rule?.priority ?? 0,
    category: rule?.category || '',
    action: rule?.action || 'REPLY',
    autoTags: rule?.autoTags || [],
  };
}

function RulePriorityCategoryFields({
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
    <div
      style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem' }}
    >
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

function RuleResponseFields({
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

export function ChatbotRuleModal({
  editingRule,
  onClose,
  onSaved,
}: {
  editingRule: ChatbotRule | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<RuleFormState>(() =>
    createRuleFormState(editingRule)
  );
  const [errorMsg, setErrorMsg] = useState('');

  const updateField = <K extends keyof RuleFormState>(
    key: K,
    value: RuleFormState[K]
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.trigger.trim()) {
      setErrorMsg('A palavra-chave é obrigatória');
      return;
    }
    if (form.action !== 'TAG_ONLY' && !form.response.trim()) {
      setErrorMsg('A mensagem de resposta é obrigatória para esta ação');
      return;
    }

    try {
      const response = await fetch('/api/chatbot/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingRule?.id || undefined,
          ...form,
          imageUrl: form.imageUrl || null,
          category: form.category || null,
        }),
      });

      if (response.ok) {
        onSaved();
      } else {
        const err = await response.json();
        setErrorMsg(err.message || 'Erro ao salvar regra');
      }
    } catch (err) {
      logger.error('Erro ao salvar regra', { err });
      setErrorMsg('Erro interno no servidor');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
      }}
    >
      <div
        className="card-glass"
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '2rem',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.5rem',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '1.2rem' }}>
            {editingRule ? 'Editar Regra' : 'Nova Regra de Auto-Resposta'}
          </h3>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#9ca3af',
            }}
          >
            <X size={20} />
          </button>
        </div>

        <form
          onSubmit={handleSaveRule}
          style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}
        >
          <RulePriorityCategoryFields
            priority={form.priority}
            category={form.category}
            onPriorityChange={(v) => updateField('priority', v)}
            onCategoryChange={(v) => updateField('category', v)}
          />

          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
          >
            <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
              Palavra-Chave / Gatilho:
            </label>
            <input
              type="text"
              value={form.trigger}
              onChange={(e) => updateField('trigger', e.target.value)}
              className="form-control"
              style={{ fontSize: '0.85rem' }}
              placeholder="Ex: preco, ola, menu, ^olá.*, \\bpreço\\b"
            />
          </div>

          <RuleMatchAndActionFields
            ruleMatchType={form.matchType}
            onMatchTypeChange={(v) => updateField('matchType', v)}
            ruleAction={form.action}
            onActionChange={(v) => updateField('action', v)}
            ruleAutoTags={form.autoTags}
            onAutoTagsChange={(v) => updateField('autoTags', v)}
          />

          <RuleResponseFields
            action={form.action}
            response={form.response}
            imageUrl={form.imageUrl}
            onResponseChange={(v) => updateField('response', v)}
            onImageUrlChange={(v) => updateField('imageUrl', v)}
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.85rem',
            }}
          >
            <input
              type="checkbox"
              id="ruleIsActive"
              checked={form.isActive}
              onChange={(e) => updateField('isActive', e.target.checked)}
            />
            <label htmlFor="ruleIsActive" style={{ cursor: 'pointer' }}>
              Regra ativa e respondendo imediatamente
            </label>
          </div>

          {errorMsg && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                color: '#ef4444',
                fontSize: '0.8rem',
              }}
            >
              <AlertCircle size={14} />
              <span>{errorMsg}</span>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '1rem',
              marginTop: '0.5rem',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              className="btn"
              style={{
                backgroundColor: 'rgba(255,255,255,0.05)',
                color: '#fff',
              }}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              <Save size={15} /> Salvar Regra
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
