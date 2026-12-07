'use client';

import React from 'react';
import {
  Bot,
  Clock,
  Save,
  Sparkles,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import type { ChatbotConfig } from './chatbot-types';
import { ChatbotAiSettingsFields } from './ChatbotAiSettingsFields';

export function ChatbotConfigPanel({
  config,
  onConfigChange,
  companies,
  selectedCompanyId,
  onSelectCompany,
  savingConfig,
  onSaveConfig,
}: {
  config: ChatbotConfig;
  onConfigChange: (config: ChatbotConfig) => void;
  companies: Array<{ id: string; name: string }>;
  selectedCompanyId: string;
  onSelectCompany: (companyId: string) => void;
  savingConfig: boolean;
  onSaveConfig: (e: React.FormEvent) => void;
}) {
  return (
    <div className="card-glass" style={{ padding: '1.75rem' }}>
      <h3
        style={{
          fontSize: '1.125rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        <Bot size={18} style={{ color: 'var(--primary)' }} />
        Configuração do Assistente
      </h3>

      <form
        onSubmit={onSaveConfig}
        style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
      >
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
        >
          <label style={{ fontSize: '0.85rem', color: '#9ca3af' }}>
            Agente de qual empresa?
          </label>
          <select
            value={selectedCompanyId}
            onChange={(e) => onSelectCompany(e.target.value)}
            className="form-control"
            style={{ fontSize: '0.85rem' }}
          >
            <option value="">Global (padrão)</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <span style={{ fontSize: '0.72rem', color: '#6b7280' }}>
            {selectedCompanyId
              ? 'Estas configurações valem só para os chips vinculados a esta empresa. Se a empresa ainda não tinha config própria, ela começa como cópia da global.'
              : 'A configuração Global é o padrão: vale para chips sem empresa vinculada ou de empresas sem config própria.'}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.75rem',
            backgroundColor: 'rgba(255,255,255,0.01)',
            border: '1px solid var(--border)',
            borderRadius: '10px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span
              style={{
                fontSize: '0.9rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              <Sparkles size={14} style={{ color: '#3b82f6' }} />
              Assistente Inteligente (Luna)
            </span>
            <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
              Usa inteligência artificial como fallback para responder conversas
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onConfigChange({ ...config, aiEnabled: !config.aiEnabled })
            }
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: config.aiEnabled ? 'var(--primary)' : '#6b7280',
            }}
          >
            {config.aiEnabled ? (
              <ToggleRight size={40} />
            ) : (
              <ToggleLeft size={40} />
            )}
          </button>
        </div>

        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
        >
          <label style={{ fontSize: '0.85rem', color: '#9ca3af' }}>
            WhatsApp do dono para alertas de respostas:
          </label>
          <input
            type="text"
            value={config.ownerAlertPhone || ''}
            onChange={(e) =>
              onConfigChange({ ...config, ownerAlertPhone: e.target.value })
            }
            className="form-control"
            style={{ fontSize: '0.85rem' }}
            placeholder="Ex: 5516999999999 (DDI + DDD + número)"
          />
          <span style={{ fontSize: '0.72rem', color: '#6b7280' }}>
            Quando um contato responder a uma campanha desta empresa pela
            primeira vez, o chip principal (instância oficial) manda um aviso
            para este número. Vazio = sem alertas.
          </span>
        </div>

        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
        >
          <label style={{ fontSize: '0.85rem', color: '#9ca3af' }}>
            Modelo de IA do atendente:
          </label>
          <select
            value={config.aiModel || ''}
            onChange={(e) =>
              onConfigChange({ ...config, aiModel: e.target.value })
            }
            className="form-control"
            style={{ fontSize: '0.85rem' }}
          >
            <option value="">Automático (padrão do sistema)</option>
            <option value="gpt-5.6-luna">Luna 5.6 — mais barato</option>
            <option value="gpt-6-luna">Luna 6</option>
            <option value="gpt-6.2-luna">Luna 6.2</option>
            <option value="gpt-5.6-terra">Terra 5.6</option>
            <option value="gpt-6-sol">Sol 6 — mais forte</option>
            <option value="gpt-6.2-sol">Sol 6.2</option>
            <option value="gpt-6-astra">Astra 6</option>
            <option value="gpt-6.2-astra">Astra 6.2</option>
          </select>
          <span style={{ fontSize: '0.72rem', color: '#6b7280' }}>
            Modelo usado nas respostas do agente desta empresa. Se um canal cair
            no provedor, troque aqui e salve: vale na hora, sem deploy. Vazio =
            padrão do sistema.
          </span>
        </div>

        {config.aiEnabled && (
          <ChatbotAiSettingsFields
            config={config}
            onConfigChange={onConfigChange}
          />
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.75rem',
            backgroundColor: 'rgba(255,255,255,0.01)',
            border: '1px solid var(--border)',
            borderRadius: '10px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span
              style={{
                fontSize: '0.9rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              <Clock size={14} style={{ color: '#f59e0b' }} />
              Restringir a Horário Comercial
            </span>
            <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
              Responder mensagens apenas dentro do horário configurado
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onConfigChange({
                ...config,
                businessHoursOnly: !config.businessHoursOnly,
              })
            }
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: config.businessHoursOnly ? 'var(--primary)' : '#6b7280',
            }}
          >
            {config.businessHoursOnly ? (
              <ToggleRight size={40} />
            ) : (
              <ToggleLeft size={40} />
            )}
          </button>
        </div>

        {config.businessHoursOnly && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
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
              <label style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
                Hora de Início:
              </label>
              <select
                value={config.startHour}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    startHour: parseInt(e.target.value, 10),
                  })
                }
                className="form-control"
                style={{ fontSize: '0.85rem' }}
              >
                {Array.from({ length: 24 }).map((_, h) => (
                  <option key={h} value={h}>
                    {h.toString().padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem',
              }}
            >
              <label style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
                Hora de Término:
              </label>
              <select
                value={config.endHour}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    endHour: parseInt(e.target.value, 10),
                  })
                }
                className="form-control"
                style={{ fontSize: '0.85rem' }}
              >
                {Array.from({ length: 24 }).map((_, h) => (
                  <option key={h} value={h}>
                    {h.toString().padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={savingConfig}
          className="btn btn-primary"
          style={{
            marginTop: '0.5rem',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <Save size={16} />
          {savingConfig ? 'Salvando...' : 'Salvar Configurações'}
        </button>
      </form>
    </div>
  );
}
