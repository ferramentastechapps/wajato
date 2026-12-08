'use client';

import React, { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { logger } from '@/lib/logger';
import type {
  ChatbotConfig,
  ChatbotLog,
  ChatbotRule,
} from '@/components/chatbot/chatbot-types';
import { ChatbotConfigPanel } from '@/components/chatbot/ChatbotConfigPanel';
import { ChatbotLogsPanel } from '@/components/chatbot/ChatbotLogsPanel';
import { ChatbotRulesTable } from '@/components/chatbot/ChatbotRulesTable';
import { ChatbotRuleModal } from '@/components/chatbot/ChatbotRuleModal';

const DEFAULT_CHATBOT_CONFIG: ChatbotConfig = {
  aiEnabled: false,
  aiContext:
    'Você é um assistente de atendimento virtual prestativo e educado.',
  flowScript: '',
  trialPanelConfig: '',
  agentMedia: '',
  ownerAlertPhone: '',
  aiModel: '',
  geminiApiKey: '',
  businessHoursOnly: false,
  startHour: 8,
  endHour: 18,
};

function ChatbotLoadingView() {
  return (
    <AppLayout title="Auto-Responder & Chatbot IA">
      <div
        className="card-glass"
        style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af' }}
      >
        <div
          style={{
            width: '32px',
            height: '32px',
            border: '3px solid rgba(59, 130, 246,0.1)',
            borderTopColor: '#3b82f6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 1rem',
          }}
        />
        <span>Carregando módulo de chatbot...</span>
      </div>
    </AppLayout>
  );
}

function useChatbotPage() {
  const [rules, setRules] = useState<ChatbotRule[]>([]);
  const [logs, setLogs] = useState<ChatbotLog[]>([]);
  const [config, setConfig] = useState<ChatbotConfig>(DEFAULT_CHATBOT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<ChatbotRule | null>(null);
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>(
    []
  );
  const [selectedCompanyId, setSelectedCompanyId] = useState('');

  const fetchConfig = async (companyId: string) => {
    const url = companyId
      ? `/api/chatbot/config?companyId=${companyId}`
      : '/api/chatbot/config';
    const configRes = await fetch(url);
    if (configRes.ok) {
      const configData = await configRes.json();
      setConfig(configData.config);
    }
  };

  const handleSelectCompany = async (companyId: string) => {
    setSelectedCompanyId(companyId);
    try {
      await fetchConfig(companyId);
    } catch (err) {
      logger.error('Erro ao buscar configuração da empresa', { err });
    }
  };

  const fetchData = async () => {
    try {
      await fetchConfig(selectedCompanyId);

      const companiesRes = await fetch('/api/companies');
      if (companiesRes.ok) {
        const companiesData = await companiesRes.json();
        setCompanies(
          (companiesData.companies || []).map(
            (c: { id: string; name: string }) => ({ id: c.id, name: c.name })
          )
        );
      }

      const rulesRes = await fetch('/api/chatbot/rules');
      if (rulesRes.ok) {
        const rulesData = await rulesRes.json();
        setRules(rulesData.rules || []);
        setLogs(rulesData.logs || []);
      }
    } catch (err) {
      logger.error('Erro ao buscar dados do chatbot', { err });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const response = await fetch('/api/chatbot/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...config,
          companyId: selectedCompanyId || null,
        }),
      });
      if (response.ok) {
        alert('Configurações do chatbot salvas com sucesso!');
        fetchData();
      } else {
        const err = await response.json();
        alert(`Erro: ${err.message}`);
      }
    } catch (err) {
      logger.error('Erro ao salvar configuração', { err });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleDeleteRule = async (id: string) => {
    if (!confirm('Deseja realmente excluir esta regra?')) return;
    try {
      const response = await fetch(`/api/chatbot/rules?id=${id}`, {
        method: 'DELETE',
      });
      if (response.ok) fetchData();
      else {
        const err = await response.json();
        alert(`Erro: ${err.message}`);
      }
    } catch (err) {
      logger.error('Erro ao excluir regra', { err });
    }
  };

  const handleToggleRuleActive = async (rule: ChatbotRule) => {
    try {
      const response = await fetch('/api/chatbot/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...rule, isActive: !rule.isActive }),
      });
      if (response.ok) fetchData();
    } catch (err) {
      logger.error('Erro ao alternar status da regra', { err });
    }
  };

  return {
    rules,
    logs,
    config,
    setConfig,
    loading,
    savingConfig,
    isModalOpen,
    setIsModalOpen,
    editingRule,
    setEditingRule,
    companies,
    selectedCompanyId,
    fetchData,
    handleSelectCompany,
    handleSaveConfig,
    handleDeleteRule,
    handleToggleRuleActive,
  };
}

export default function ChatbotPage() {
  const c = useChatbotPage();

  if (c.loading) return <ChatbotLoadingView />;

  return (
    <AppLayout title="Auto-Responder & Chatbot IA">
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(400px, 100%), 1fr))',
          gap: '2rem',
          marginBottom: '2.5rem',
        }}
      >
        <ChatbotConfigPanel
          config={c.config}
          onConfigChange={c.setConfig}
          companies={c.companies}
          selectedCompanyId={c.selectedCompanyId}
          onSelectCompany={c.handleSelectCompany}
          savingConfig={c.savingConfig}
          onSaveConfig={c.handleSaveConfig}
        />

        <ChatbotLogsPanel logs={c.logs} />
      </div>

      <ChatbotRulesTable
        rules={c.rules}
        onNewRule={() => {
          c.setEditingRule(null);
          c.setIsModalOpen(true);
        }}
        onEditRule={(rule) => {
          c.setEditingRule(rule);
          c.setIsModalOpen(true);
        }}
        onDeleteRule={c.handleDeleteRule}
        onToggleRuleActive={c.handleToggleRuleActive}
      />

      {c.isModalOpen && (
        <ChatbotRuleModal
          key={c.editingRule?.id || 'new'}
          editingRule={c.editingRule}
          onClose={() => c.setIsModalOpen(false)}
          onSaved={() => {
            c.setIsModalOpen(false);
            c.fetchData();
          }}
        />
      )}

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </AppLayout>
  );
}
