'use client';

import { useState } from 'react';
import type { Company } from './company-types';

export type CompanyTabKey = 'info' | 'catalog' | 'faq' | 'ai';

export const PREV_COMPANY_TAB: Partial<Record<CompanyTabKey, CompanyTabKey>> = {
  catalog: 'info',
  faq: 'catalog',
  ai: 'faq',
};

export const NEXT_COMPANY_TAB: Partial<Record<CompanyTabKey, CompanyTabKey>> = {
  info: 'catalog',
  catalog: 'faq',
  faq: 'ai',
};

interface CompanyFieldsState {
  name: string;
  segment: string;
  description: string;
  productsServices: string;
  faq: string;
  policies: string;
  contactInfo: string;
  toneOfVoice: string;
  aiInstructions: string;
  isDefault: boolean;
}

function buildInitialFields(
  editingCompany: Company | null,
  defaultWhenEmpty: boolean
): CompanyFieldsState {
  if (!editingCompany) {
    return {
      name: '',
      segment: '',
      description: '',
      productsServices: '',
      faq: '',
      policies: '',
      contactInfo: '',
      toneOfVoice: 'Amigável, consultivo e prestativo',
      aiInstructions: '',
      isDefault: defaultWhenEmpty,
    };
  }
  return {
    name: editingCompany.name || '',
    segment: editingCompany.segment || '',
    description: editingCompany.description || '',
    productsServices: editingCompany.productsServices || '',
    faq: editingCompany.faq || '',
    policies: editingCompany.policies || '',
    contactInfo: editingCompany.contactInfo || '',
    toneOfVoice:
      editingCompany.toneOfVoice || 'Amigável, consultivo e prestativo',
    aiInstructions: editingCompany.aiInstructions || '',
    isDefault: editingCompany.isDefault,
  };
}

function validateCompanyForm(
  fields: CompanyFieldsState
): { error: string; tab: CompanyTabKey } | null {
  if (!fields.name.trim()) {
    return { error: 'O nome da empresa é obrigatório', tab: 'info' };
  }
  if (!fields.description.trim()) {
    return {
      error: 'A descrição institucional da empresa é obrigatória',
      tab: 'info',
    };
  }
  if (!fields.productsServices.trim()) {
    return {
      error:
        'Os produtos, serviços e preços são obrigatórios para a IA responder aos clientes',
      tab: 'catalog',
    };
  }
  return null;
}

async function submitCompanyRequest(
  editingCompany: Company | null,
  fields: CompanyFieldsState
): Promise<string | null> {
  const payload = {
    name: fields.name,
    segment: fields.segment || null,
    description: fields.description,
    productsServices: fields.productsServices,
    faq: fields.faq || null,
    policies: fields.policies || null,
    contactInfo: fields.contactInfo || null,
    toneOfVoice: fields.toneOfVoice || null,
    aiInstructions: fields.aiInstructions || null,
    isDefault: fields.isDefault,
  };
  const url = editingCompany
    ? `/api/companies/${editingCompany.id}`
    : '/api/companies';
  const res = await fetch(url, {
    method: editingCompany ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.ok) return null;
  const data = await res.json();
  return data.message || 'Erro ao salvar empresa';
}

export function useCompanyForm(
  editingCompany: Company | null,
  defaultWhenEmpty: boolean,
  onSaved: () => void
) {
  const [activeTab, setActiveTab] = useState<CompanyTabKey>('info');
  const [fields, setFields] = useState<CompanyFieldsState>(() =>
    buildInitialFields(editingCompany, defaultWhenEmpty)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const patchField = <K extends keyof CompanyFieldsState>(
    key: K,
    val: CompanyFieldsState[K]
  ) => setFields((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const invalid = validateCompanyForm(fields);
    if (invalid) {
      setErrorMsg(invalid.error);
      setActiveTab(invalid.tab);
      return;
    }

    setIsSubmitting(true);
    try {
      const serverErr = await submitCompanyRequest(editingCompany, fields);
      if (serverErr) setErrorMsg(serverErr);
      else onSaved();
    } catch {
      setErrorMsg('Erro de conexão ao salvar.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    activeTab,
    setActiveTab,
    name: fields.name,
    setName: (v: string) => patchField('name', v),
    segment: fields.segment,
    setSegment: (v: string) => patchField('segment', v),
    description: fields.description,
    setDescription: (v: string) => patchField('description', v),
    productsServices: fields.productsServices,
    setProductsServices: (updater: string | ((prev: string) => string)) =>
      patchField(
        'productsServices',
        typeof updater === 'function' ? updater(fields.productsServices) : updater
      ),
    faq: fields.faq,
    setFaq: (v: string) => patchField('faq', v),
    policies: fields.policies,
    setPolicies: (v: string) => patchField('policies', v),
    contactInfo: fields.contactInfo,
    setContactInfo: (v: string) => patchField('contactInfo', v),
    toneOfVoice: fields.toneOfVoice,
    setToneOfVoice: (v: string) => patchField('toneOfVoice', v),
    aiInstructions: fields.aiInstructions,
    setAiInstructions: (v: string) => patchField('aiInstructions', v),
    isDefault: fields.isDefault,
    setIsDefault: (v: boolean) => patchField('isDefault', v),
    isSubmitting,
    errorMsg,
    handleSubmit,
  };
}
