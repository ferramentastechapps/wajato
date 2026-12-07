'use client';

import React, { useState } from 'react';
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
import { CompanyCatalogTab } from './CompanyCatalogTab';
import { CompanyFaqAndAiTabs, CompanyInfoTab } from './CompanyBasicTabs';

type TabKey = 'info' | 'catalog' | 'faq' | 'ai';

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
  const [activeTab, setActiveTab] = useState<TabKey>('info');
  const [name, setName] = useState(editingCompany?.name || '');
  const [segment, setSegment] = useState(editingCompany?.segment || '');
  const [description, setDescription] = useState(
    editingCompany?.description || ''
  );
  const [productsServices, setProductsServices] = useState(
    editingCompany?.productsServices || ''
  );
  const [faq, setFaq] = useState(editingCompany?.faq || '');
  const [policies, setPolicies] = useState(editingCompany?.policies || '');
  const [contactInfo, setContactInfo] = useState(
    editingCompany?.contactInfo || ''
  );
  const [toneOfVoice, setToneOfVoice] = useState(
    editingCompany?.toneOfVoice || 'Amigável, consultivo e prestativo'
  );
  const [aiInstructions, setAiInstructions] = useState(
    editingCompany?.aiInstructions || ''
  );
  const [isDefault, setIsDefault] = useState(
    editingCompany ? editingCompany.isDefault : defaultWhenEmpty
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim()) {
      setErrorMsg('O nome da empresa é obrigatório');
      setActiveTab('info');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('A descrição institucional da empresa é obrigatória');
      setActiveTab('info');
      return;
    }
    if (!productsServices.trim()) {
      setErrorMsg(
        'Os produtos, serviços e preços são obrigatórios para a IA responder aos clientes'
      );
      setActiveTab('catalog');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name,
        segment: segment || null,
        description,
        productsServices,
        faq: faq || null,
        policies: policies || null,
        contactInfo: contactInfo || null,
        toneOfVoice: toneOfVoice || null,
        aiInstructions: aiInstructions || null,
        isDefault,
      };
      const url = editingCompany
        ? `/api/companies/${editingCompany.id}`
        : '/api/companies';
      const res = await fetch(url, {
        method: editingCompany ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        onSaved();
      } else {
        const data = await res.json();
        setErrorMsg(data.message || 'Erro ao salvar empresa');
      }
    } catch {
      setErrorMsg('Erro de conexão ao salvar.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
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

        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
            background: 'rgba(0,0,0,0.2)',
            overflowX: 'auto',
          }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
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

        <form onSubmit={handleSubmit}>
          <div
            className="modal-body"
            style={{ padding: '1.5rem', maxHeight: '65vh', overflowY: 'auto' }}
          >
            {errorMsg && (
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
                <span>{errorMsg}</span>
              </div>
            )}

            {activeTab === 'info' && (
              <CompanyInfoTab
                name={name}
                onNameChange={setName}
                segment={segment}
                onSegmentChange={setSegment}
                description={description}
                onDescriptionChange={setDescription}
                isDefault={isDefault}
                onIsDefaultChange={setIsDefault}
              />
            )}

            {activeTab === 'catalog' && (
              <CompanyCatalogTab
                productsServices={productsServices}
                onProductsServicesChange={setProductsServices}
              />
            )}

            {(activeTab === 'faq' || activeTab === 'ai') && (
              <CompanyFaqAndAiTabs
                activeTab={activeTab}
                faq={faq}
                onFaqChange={setFaq}
                policies={policies}
                onPoliciesChange={setPolicies}
                contactInfo={contactInfo}
                onContactInfoChange={setContactInfo}
                toneOfVoice={toneOfVoice}
                onToneOfVoiceChange={setToneOfVoice}
                aiInstructions={aiInstructions}
                onAiInstructionsChange={setAiInstructions}
              />
            )}
          </div>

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
              {activeTab !== 'info' && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    if (activeTab === 'catalog') setActiveTab('info');
                    if (activeTab === 'faq') setActiveTab('catalog');
                    if (activeTab === 'ai') setActiveTab('faq');
                  }}
                >
                  Voltar
                </button>
              )}
              {activeTab !== 'ai' ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (activeTab === 'info') setActiveTab('catalog');
                    if (activeTab === 'catalog') setActiveTab('faq');
                    if (activeTab === 'faq') setActiveTab('ai');
                  }}
                >
                  Avançar
                </button>
              ) : (
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? 'Salvando...'
                    : 'Salvar Empresa & Conhecimento'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
