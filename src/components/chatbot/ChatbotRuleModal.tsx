'use client';

import React, { useState } from 'react';
import { AlertCircle, Save, X } from 'lucide-react';
import type { ChatbotRule } from './chatbot-types';
import { RuleMatchAndActionFields } from './RuleMatchAndActionFields';

export function ChatbotRuleModal({
  editingRule,
  onClose,
  onSaved,
}: {
  editingRule: ChatbotRule | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [ruleTrigger, setRuleTrigger] = useState(editingRule?.trigger || '');
  const [ruleMatchType, setRuleMatchType] = useState<
    'EXACT' | 'CONTAINS' | 'STARTS_WITH' | 'REGEX'
  >(editingRule?.matchType || 'EXACT');
  const [ruleResponse, setRuleResponse] = useState(editingRule?.response || '');
  const [ruleImageUrl, setRuleImageUrl] = useState(editingRule?.imageUrl || '');
  const [ruleIsActive, setRuleIsActive] = useState(
    editingRule ? editingRule.isActive : true
  );
  const [rulePriority, setRulePriority] = useState(editingRule?.priority ?? 0);
  const [ruleCategory, setRuleCategory] = useState(editingRule?.category || '');
  const [ruleAction, setRuleAction] = useState<
    'REPLY' | 'TAG_AND_REPLY' | 'OPTOUT_AND_REPLY' | 'TAG_ONLY'
  >(editingRule?.action || 'REPLY');
  const [ruleAutoTags, setRuleAutoTags] = useState<string[]>(
    editingRule?.autoTags || []
  );
  const [errorMsg, setErrorMsg] = useState('');

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!ruleTrigger.trim()) {
      setErrorMsg('A palavra-chave é obrigatória');
      return;
    }
    if (ruleAction !== 'TAG_ONLY' && !ruleResponse.trim()) {
      setErrorMsg('A mensagem de resposta é obrigatória para esta ação');
      return;
    }

    try {
      const payload = {
        id: editingRule?.id || undefined,
        trigger: ruleTrigger,
        matchType: ruleMatchType,
        response: ruleResponse,
        imageUrl: ruleImageUrl || null,
        isActive: ruleIsActive,
        priority: rulePriority,
        category: ruleCategory || null,
        action: ruleAction,
        autoTags: ruleAutoTags,
      };

      const response = await fetch('/api/chatbot/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        onSaved();
      } else {
        const err = await response.json();
        setErrorMsg(err.message || 'Erro ao salvar regra');
      }
    } catch (err) {
      console.error('Erro ao salvar regra:', err);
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
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 2fr',
              gap: '1rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem',
              }}
            >
              <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
                Prioridade{' '}
                <span style={{ color: '#6b7280' }}>(menor = primeiro)</span>
              </label>
              <input
                type="number"
                min={0}
                max={999}
                value={rulePriority}
                onChange={(e) => setRulePriority(Number(e.target.value))}
                className="form-control"
                style={{ fontSize: '0.85rem' }}
              />
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem',
              }}
            >
              <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
                Categoria <span style={{ color: '#6b7280' }}>(opcional)</span>
              </label>
              <select
                value={ruleCategory}
                onChange={(e) => setRuleCategory(e.target.value)}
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

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.25rem',
            }}
          >
            <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
              Palavra-Chave / Gatilho:
            </label>
            <input
              type="text"
              value={ruleTrigger}
              onChange={(e) => setRuleTrigger(e.target.value)}
              className="form-control"
              style={{ fontSize: '0.85rem' }}
              placeholder="Ex: preco, ola, menu, ^olá.*, \\bpreço\\b"
            />
          </div>

          <RuleMatchAndActionFields
            ruleMatchType={ruleMatchType}
            onMatchTypeChange={setRuleMatchType}
            ruleAction={ruleAction}
            onActionChange={setRuleAction}
            ruleAutoTags={ruleAutoTags}
            onAutoTagsChange={setRuleAutoTags}
          />

          {ruleAction !== 'TAG_ONLY' && (
            <>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem',
                }}
              >
                <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
                  Mensagem de Resposta:
                  {ruleAction === 'OPTOUT_AND_REPLY' && (
                    <span style={{ color: '#f87171', marginLeft: '0.4rem' }}>
                      (confirmação de opt-out)
                    </span>
                  )}
                </label>
                <textarea
                  value={ruleResponse}
                  onChange={(e) => setRuleResponse(e.target.value)}
                  className="form-control"
                  style={{
                    minHeight: '90px',
                    fontSize: '0.85rem',
                    resize: 'vertical',
                  }}
                  placeholder="Digite o texto que será enviado automaticamente."
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem',
                }}
              >
                <label style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
                  URL da Imagem Opcional:
                </label>
                <input
                  type="text"
                  value={ruleImageUrl}
                  onChange={(e) => setRuleImageUrl(e.target.value)}
                  className="form-control"
                  style={{ fontSize: '0.85rem' }}
                  placeholder="https://exemplo.com/imagem.png"
                />
              </div>
            </>
          )}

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
              checked={ruleIsActive}
              onChange={(e) => setRuleIsActive(e.target.checked)}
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
