'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { ChatbotConfig } from './chatbot-types';
import { AgentMediaFields } from './AgentMediaFields';

function GeminiApiKeyField({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const [showApiKey, setShowApiKey] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <label
        style={{
          fontSize: '0.85rem',
          color: '#9ca3af',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span>Chave da IA (Luna via teamsoclo):</span>
        <span
          style={{
            fontSize: '0.7rem',
            color: 'var(--primary)',
            opacity: 0.85,
          }}
        >
          Opcional (usa a global do servidor se vazia)
        </span>
      </label>
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <input
          type={showApiKey ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="form-control"
          style={{ paddingRight: '2.5rem', fontSize: '0.85rem' }}
          placeholder="Cole sua chave da IA (Luna via teamsoclo)"
        />
        <button
          type="button"
          onClick={() => setShowApiKey(!showApiKey)}
          style={{
            position: 'absolute',
            right: '0.75rem',
            background: 'none',
            border: 'none',
            color: '#9ca3af',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
          }}
        >
          {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );
}

export function ChatbotAiSettingsFields({
  config,
  onConfigChange,
}: {
  config: ChatbotConfig;
  onConfigChange: (config: ChatbotConfig) => void;
}) {
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <label style={{ fontSize: '0.85rem', color: '#9ca3af' }}>
          Instruções de Personalidade & Contexto da IA:
        </label>
        <textarea
          value={config.aiContext}
          onChange={(e) =>
            onConfigChange({ ...config, aiContext: e.target.value })
          }
          className="form-control"
          style={{
            minHeight: '120px',
            fontSize: '0.85rem',
            resize: 'vertical',
          }}
          placeholder="Ex: Você é o atendente da loja X. Seja gentil, ofereça ajuda sobre calçados e redirecione para o telefone X se pedirem suporte avançado."
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <label style={{ fontSize: '0.85rem', color: '#9ca3af' }}>
          Roteiro do Agente (desta empresa):
        </label>
        <textarea
          value={config.flowScript || ''}
          onChange={(e) =>
            onConfigChange({ ...config, flowScript: e.target.value })
          }
          className="form-control"
          style={{
            minHeight: '260px',
            fontSize: '0.85rem',
            resize: 'vertical',
          }}
          placeholder="O fluxo de atendimento que o agente desta empresa segue (abertura, passos, ações). Vazio = sem roteiro próprio."
        />
        <span style={{ fontSize: '0.72rem', color: '#6b7280' }}>
          Vale só para a empresa selecionada acima. Alterar aqui não precisa de
          deploy: salva e já está valendo.
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <label style={{ fontSize: '0.85rem', color: '#9ca3af' }}>
          Links dos Painéis de Teste (JSON, desta empresa):
        </label>
        <textarea
          value={config.trialPanelConfig || ''}
          onChange={(e) =>
            onConfigChange({
              ...config,
              trialPanelConfig: e.target.value,
            })
          }
          className="form-control"
          style={{
            minHeight: '120px',
            fontSize: '0.8rem',
            resize: 'vertical',
            fontFamily: 'monospace',
          }}
          placeholder='{"plusUrl": "https://painelplus.site/api/chatbot/...", "smartplayBase": "https://smartplaypainel.site/api/chatbot/...", "smartplayServers": [{"name": "ZEROUM", "packages": {"completo": "...", "unitv": "..."}}]}'
        />
        <span style={{ fontSize: '0.72rem', color: '#6b7280' }}>
          Links que geram o teste grátis desta empresa. Vazio = gera só pela API
          reserva.
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <label style={{ fontSize: '0.85rem', color: '#9ca3af' }}>
          Mídias do Agente (desta empresa):
        </label>
        <AgentMediaFields
          value={config.agentMedia || ''}
          onChange={(json) => onConfigChange({ ...config, agentMedia: json })}
        />
        <span style={{ fontSize: '0.72rem', color: '#6b7280' }}>
          O agente envia estas mídias quando o roteiro pede (imagem do app pra
          identificar na loja, tutorial do Media Station X). Vazio = não envia.
          Vale só para a empresa selecionada.
        </span>
      </div>

      <GeminiApiKeyField
        value={config.geminiApiKey || ''}
        onChange={(geminiApiKey) => onConfigChange({ ...config, geminiApiKey })}
      />
    </>
  );
}
