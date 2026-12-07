'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { Template } from './template-types';

const DEFAULT_BODY =
  'Olá {{nome}},\n\nTemos novas promoções imperdíveis hoje! Clique no link abaixo para entrar no nosso grupo oficial:\n\n👉 {{link}}\n\nTe espero lá!';
const DEFAULT_HOOK_MSG =
  'Olá {{nome}}, tudo bem? Posso te passar uma informação rápida?';
const DEFAULT_HOOK_VARIANTS = [
  'Oi {{nome}}, tudo bem com você?',
  'Opa {{nome}}, como vai? Tudo bem?',
];

export function useTemplateForm() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showEditor, setShowEditor] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(
    null
  );
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [bodyVariants, setBodyVariants] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [imageUploadMode, setImageUploadMode] = useState<'upload' | 'url'>(
    'upload'
  );

  const [enableHook, setEnableHook] = useState(false);
  const [hookMessage, setHookMessage] = useState(DEFAULT_HOOK_MSG);
  const [hookVariants, setHookVariants] = useState<string[]>(
    DEFAULT_HOOK_VARIANTS
  );
  const [hookMode, setHookMode] = useState<'ON_REPLY' | 'DELAY'>('ON_REPLY');
  const [hookDelay, setHookDelay] = useState(15);
  const [previewHookIdx, setPreviewHookIdx] = useState(0);
  const [previewBodyIdx, setPreviewBodyIdx] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hookTextareaRef = useRef<HTMLTextAreaElement>(null);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/templates');
      if (response.ok) {
        const data = await response.json();
        setTemplates(data.templates || []);
      }
    } catch (err) {
      console.error('Erro ao carregar templates:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleNewTemplate = () => {
    setEditingTemplateId(null);
    setName('');
    setBody(DEFAULT_BODY);
    setBodyVariants([]);
    setImageUrl('');
    setImageUploadMode('upload');
    setEnableHook(false);
    setHookMessage(DEFAULT_HOOK_MSG);
    setHookVariants(DEFAULT_HOOK_VARIANTS);
    setHookMode('ON_REPLY');
    setHookDelay(15);
    setPreviewHookIdx(0);
    setPreviewBodyIdx(0);
    setShowEditor(true);
  };

  const handleEditTemplate = (tmpl: Template) => {
    setEditingTemplateId(tmpl.id);
    setName(tmpl.name);
    setBody(tmpl.body);
    setBodyVariants(Array.isArray(tmpl.bodyVariants) ? tmpl.bodyVariants : []);
    setImageUrl(tmpl.imageUrl || '');
    setImageUploadMode(
      tmpl.imageUrl && !tmpl.imageUrl.includes('/uploads/') ? 'url' : 'upload'
    );
    setEnableHook(Boolean(tmpl.enableHook));
    setHookMessage(tmpl.hookMessage || DEFAULT_HOOK_MSG);
    setHookVariants(
      Array.isArray(tmpl.hookVariants) && tmpl.hookVariants.length > 0
        ? tmpl.hookVariants
        : []
    );
    setHookMode(tmpl.hookMode === 'DELAY' ? 'DELAY' : 'ON_REPLY');
    setHookDelay(tmpl.hookDelay || 15);
    setPreviewHookIdx(0);
    setPreviewBodyIdx(0);
    setShowEditor(true);
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!confirm('Deseja realmente excluir este template?')) return;
    try {
      const response = await fetch(`/api/templates?id=${id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        fetchTemplates();
        if (editingTemplateId === id) setShowEditor(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !body) return;
    setIsSubmitting(true);
    try {
      const cleanHookVariants = hookVariants
        .map((v) => v.trim())
        .filter((v) => v.length > 0);
      const cleanBodyVariants = bodyVariants
        .map((v) => v.trim())
        .filter((v) => v.length > 0);

      const response = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingTemplateId,
          name,
          body,
          bodyVariants: cleanBodyVariants,
          imageUrl: imageUrl || null,
          enableHook,
          hookMessage: enableHook ? hookMessage.trim() : null,
          hookVariants: enableHook ? cleanHookVariants : [],
          hookMode: enableHook ? hookMode : 'ON_REPLY',
          hookDelay: enableHook ? Number(hookDelay) : 15,
        }),
      });
      if (response.ok) {
        setShowEditor(false);
        fetchTemplates();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const injectVariable = (variable: string, target: 'main' | 'hook') => {
    const textarea =
      target === 'main' ? textareaRef.current : hookTextareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const newText =
      text.substring(0, start) + variable + text.substring(end, text.length);
    if (target === 'main') setBody(newText);
    else setHookMessage(newText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + variable.length,
        start + variable.length
      );
    }, 50);
  };

  return {
    templates,
    loading,
    isSubmitting,
    showEditor,
    setShowEditor,
    editingTemplateId,
    name,
    setName,
    body,
    setBody,
    bodyVariants,
    setBodyVariants,
    imageUrl,
    setImageUrl,
    imageUploadMode,
    setImageUploadMode,
    enableHook,
    setEnableHook,
    hookMessage,
    setHookMessage,
    hookVariants,
    setHookVariants,
    hookMode,
    setHookMode,
    hookDelay,
    setHookDelay,
    previewHookIdx,
    setPreviewHookIdx,
    previewBodyIdx,
    setPreviewBodyIdx,
    textareaRef,
    hookTextareaRef,
    handleNewTemplate,
    handleEditTemplate,
    handleDeleteTemplate,
    handleSubmit,
    injectVariable,
  };
}
