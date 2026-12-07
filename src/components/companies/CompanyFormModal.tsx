'use client';

import React from 'react';
import {
  AlertCircle,
  Building2,
  HelpCircle,
  Info,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import type { Company } from './company-types';
import { CompanyFaqAndAiTabs, CompanyInfoTab } from './CompanyBasicTabs';
import { CompanyCatalogTab } from './CompanyCatalogTab';
import {
  type CompanyTabKey,
  NEXT_COMPANY_TAB,
  PREV_COMPANY_TAB,
  useCompanyForm,
} from './useCompanyForm';

const TABS: Array<{
  key: CompanyTabKey;
  label: string;
  icon: React.ReactNode;
}> = [
  { key: 'info', label: '1. Identificação', icon: <Info size={14} /> },
  {
    key: 'catalog',
    label: '2. Produtos, Serviços & Preços',
    icon: <ShoppingBag size={14} />,
  },
  {
    key: 'faq',
    label: '3. FAQ, Pagamentos & Políticas',
    icon: <HelpCircle size={14} />,
  },
  {
    key: 'ai',
    label: '4. Canais & Instruções da IA',
    icon: <Sparkles size={14} />,
  },
];

function CompanyModalTabsBar({
  activeTab,
  onSelect,
}: {
  activeTab: CompanyTabKey;
  onSelect: (tab: CompanyTabKey) => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        background: 'rgba(0,0,0,0.2)',
        overflowX: 'auto',
      }}
    >
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => onSelect(tab.key)}
          style={{
            padding: '0.75rem 1.25rem',
            fontSize: '0.82rem',
            fontWeight: 600,
            border: 'none',
            background: 'none',
            cursor: 'pointer',
            color: activeTab === tab.key ? '#3b82f6' : '#94a3b8',
            borderBottom:
              activeTab === tab.key
                ? '2px solid #3b82f6'
                : '2px solid transparent',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            whiteSpace: 'nowrap',
          }}
        >
          {tab.icon} {tab.label}
        </button>
      ))}
    </div>
  );
}

function CompanyModalFooter({
  activeTab,
  isSubmitting,
  onClose,
  onNavigate,
}: {
  activeTab: CompanyTabKey;
  isSubmitting: boolean;
  onClose: () => void;
  onNavigate: (tab: CompanyTabKey) => void;
}) {
  const prevTab = PREV_COMPANY_TAB[activeTab];
  const nextTab = NEXT_COMPANY_TAB[activeTab];

  return (
    <div
      className="modal-footer"
      style={{
        borderTop: '1px solid rgba(255,255,255,0.08)',
        padding: '1rem 1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
      }}
    >
      <button
        type="button"
        className="btn btn-secondary"
        onClick={onClose}
        disabled={isSubmitting}
      >
        Cancelar
      </button>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        {prevTab && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate(prevTab)}
          >
            Voltar
          </button>
        )}
        {nextTab ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate(nextTab)}
          >
            Avançar
          </button>
        ) : (
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Salvando...' : 'Salvar Empresa & Conhecimento'}
          </button>
        )}
      </div>
    </div>
  );
}

export function CompanyFormModal({
  editingCompany,
  defaultWhenEmpty,
  onClose,
  onSaved,
}: {
  editingCompany: Company | null;
  defaultWhenEmpty: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const form = useCompanyForm(editingCompany, defaultWhenEmpty, onSaved);

  return (
    <div className="modal-overlay" style={{ zIndex: 1000 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '850px',
          width: '100%',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div
          className="modal-header"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
        >
          <h3
            className="modal-title"
            style={{
              fontSize: '1.2rem',
              fontWeight: 700,
              color: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <Building2 size={20} color="#3b82f6" />
            {editingCompany
              ? `Editar Empresa: ${editingCompany.name}`
              : 'Cadastrar Nova Empresa & Base de Conhecimento'}
          </h3>
          <X className="modal-close" onClick={onClose} />
        </div>

        <CompanyModalTabsBar
          activeTab={form.activeTab}
          onSelect={form.setActiveTab}
        />

        <form onSubmit={form.handleSubmit}>
          <div
            className="modal-body"
            style={{ padding: '1.5rem', maxHeight: '65vh', overflowY: 'auto' }}
          >
            {form.errorMsg && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  backgroundColor: 'rgba(239,68,68,0.1)',
                  border: '1px solid rgba(239,68,68,0.2)',
                  color: '#ef4444',
                  padding: '0.75rem',
                  borderRadius: '8px',
                  fontSize: '0.8125rem',
                  marginBottom: '1.25rem',
                }}
              >
                <AlertCircle size={16} />
                <span>{form.errorMsg}</span>
              </div>
            )}

            {form.activeTab === 'info' && (
              <CompanyInfoTab
                name={form.name}
                onNameChange={form.setName}
                segment={form.segment}
                onSegmentChange={form.setSegment}
                description={form.description}
                onDescriptionChange={form.setDescription}
                isDefault={form.isDefault}
                onIsDefaultChange={form.setIsDefault}
              />
            )}

            {form.activeTab === 'catalog' && (
              <CompanyCatalogTab
                productsServices={form.productsServices}
                onProductsServicesChange={form.setProductsServices}
              />
            )}

            {(form.activeTab === 'faq' || form.activeTab === 'ai') && (
              <CompanyFaqAndAiTabs
                activeTab={form.activeTab}
                faq={form.faq}
                onFaqChange={form.setFaq}
                policies={form.policies}
                onPoliciesChange={form.setPolicies}
                contactInfo={form.contactInfo}
                onContactInfoChange={form.setContactInfo}
                toneOfVoice={form.toneOfVoice}
                onToneOfVoiceChange={form.setToneOfVoice}
                aiInstructions={form.aiInstructions}
                onAiInstructionsChange={form.setAiInstructions}
              />
            )}
          </div>

          <CompanyModalFooter
            activeTab={form.activeTab}
            isSubmitting={form.isSubmitting}
            onClose={onClose}
            onNavigate={form.setActiveTab}
          />
        </form>
      </div>
    </div>
  );
}
