'use client';

import React, { useEffect, useRef, useState } from 'react';
import { logger } from '@/lib/logger';
import type { Template, TemplateBodyVariantMedia } from './template-types';

const DEFAULT_BODY =
  'Olá {{nome}},\n\nTemos novas promoções imperdíveis hoje! Clique no link abaixo para entrar no nosso grupo oficial:\n\n👉 {{link}}\n\nTe espero lá!';
const DEFAULT_HOOK_MSG =
  'Olá {{nome}}, tudo bem? Posso te passar uma informação rápida?';
const DEFAULT_HOOK_VARIANTS = [
  'Oi {{nome}}, tudo bem com você?',
  'Opa {{nome}}, como vai? Tudo bem?',
];

interface TemplateEditorState {
  showEditor: boolean;
  editingTemplateId: string | null;
  name: string;
  body: string;
  bodyVariants: string[];
  bodyVariantsMedia: TemplateBodyVariantMedia[];
  imageUrl: string;
  imageUploadMode: 'upload' | 'url';
  enableHook: boolean;
  hookMessage: string;
  hookVariants: string[];
  hookMode: 'ON_REPLY' | 'DELAY';
  hookDelay: number;
  previewHookIdx: number;
  previewBodyIdx: number;
}

function createInitialEditorState(): TemplateEditorState {
  return {
    showEditor: false,
    editingTemplateId: null,
    name: '',
    body: '',
    bodyVariants: [],
    bodyVariantsMedia: [],
    imageUrl: '',
    imageUploadMode: 'upload',
    enableHook: false,
    hookMessage: DEFAULT_HOOK_MSG,
    hookVariants: DEFAULT_HOOK_VARIANTS,
    hookMode: 'ON_REPLY',
    hookDelay: 15,
    previewHookIdx: 0,
    previewBodyIdx: 0,
  };
}

function createNewEditorState(): TemplateEditorState {
  return {
    ...createInitialEditorState(),
    body: DEFAULT_BODY,
    showEditor: true,
  };
}

function createEditEditorState(tmpl: Template): TemplateEditorState {
  const isExternalUrl = Boolean(
    tmpl.imageUrl && !tmpl.imageUrl.includes('/uploads/')
  );
  const hookVariants =
    Array.isArray(tmpl.hookVariants) && tmpl.hookVariants.length > 0
      ? tmpl.hookVariants
      : [];

  // Migrate old bodyVariants to bodyVariantsMedia if needed
  const bodyVariantsMedia = Array.isArray(tmpl.bodyVariantsMedia) && tmpl.bodyVariantsMedia.length > 0
    ? tmpl.bodyVariantsMedia
    : (Array.isArray(tmpl.bodyVariants) ? tmpl.bodyVariants.map(text => ({ text, imageUrl: null })) : []);

  return {
    showEditor: true,
    editingTemplateId: tmpl.id,
    name: tmpl.name,
    body: tmpl.body,
    bodyVariants: Array.isArray(tmpl.bodyVariants) ? tmpl.bodyVariants : [],
    bodyVariantsMedia,
    imageUrl: tmpl.imageUrl || '',
    imageUploadMode: isExternalUrl ? 'url' : 'upload',
    enableHook: Boolean(tmpl.enableHook),
    hookMessage: tmpl.hookMessage || DEFAULT_HOOK_MSG,
    hookVariants,
    hookMode: tmpl.hookMode === 'DELAY' ? 'DELAY' : 'ON_REPLY',
    hookDelay: tmpl.hookDelay || 15,
    previewHookIdx: 0,
    previewBodyIdx: 0,
  };
}

function buildTemplatePayload(editor: TemplateEditorState) {
  const cleanHookVariants = editor.hookVariants
    .map((v) => v.trim())
    .filter((v) => v.length > 0);
  const cleanBodyVariantsMedia = editor.bodyVariantsMedia
    .map((v) => ({ text: v.text.trim(), imageUrl: v.imageUrl || null }))
    .filter((v) => v.text.length > 0);
  // Keep bodyVariants for backward compat (extract text only)
  const cleanBodyVariants = cleanBodyVariantsMedia.map(v => v.text);

  return {
    id: editor.editingTemplateId,
    name: editor.name,
    body: editor.body,
    bodyVariants: cleanBodyVariants,
    bodyVariantsMedia: cleanBodyVariantsMedia,
    imageUrl: editor.imageUrl || null,
    enableHook: editor.enableHook,
    hookMessage: editor.enableHook ? editor.hookMessage.trim() : null,
    hookVariants: editor.enableHook ? cleanHookVariants : [],
    hookMode: editor.enableHook ? editor.hookMode : 'ON_REPLY',
    hookDelay: editor.enableHook ? Number(editor.hookDelay) : 15,
  };
}

export function useTemplateForm() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editor, setEditor] = useState<TemplateEditorState>(
    createInitialEditorState
  );

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hookTextareaRef = useRef<HTMLTextAreaElement>(null);

  const setField = <K extends keyof TemplateEditorState>(
    key: K,
    value: React.SetStateAction<TemplateEditorState[K]>
  ) => {
    setEditor((prev) => ({
      ...prev,
      [key]:
        typeof value === 'function'
          ? (value as (curr: TemplateEditorState[K]) => TemplateEditorState[K])(
              prev[key]
            )
          : value,
    }));
  };

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/templates');
      if (response.ok) {
        const data = await response.json();
        setTemplates(data.templates || []);
      }
    } catch (err) {
      logger.error('Erro ao carregar templates', { err });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleDeleteTemplate = async (id: string) => {
    if (!confirm('Deseja realmente excluir este template?')) return;
    try {
      const response = await fetch(`/api/templates?id=${id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        fetchTemplates();
        if (editor.editingTemplateId === id) setField('showEditor', false);
      }
    } catch (err) {
      logger.error('Erro ao excluir template', { err });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor.name || !editor.body) return;
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildTemplatePayload(editor)),
      });
      if (response.ok) {
        setField('showEditor', false);
        fetchTemplates();
      }
    } catch (err) {
      logger.error('Erro ao salvar template', { err });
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
    setField(target === 'main' ? 'body' : 'hookMessage', newText);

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
    ...editor,
    setShowEditor: (v: React.SetStateAction<boolean>) =>
      setField('showEditor', v),
    setName: (v: React.SetStateAction<string>) => setField('name', v),
    setBody: (v: React.SetStateAction<string>) => setField('body', v),
    setBodyVariants: (v: React.SetStateAction<string[]>) =>
      setField('bodyVariants', v),
    setBodyVariantsMedia: (v: React.SetStateAction<TemplateBodyVariantMedia[]>) =>
      setField('bodyVariantsMedia', v),
    setImageUrl: (v: React.SetStateAction<string>) => setField('imageUrl', v),
    setImageUploadMode: (v: React.SetStateAction<'upload' | 'url'>) =>
      setField('imageUploadMode', v),
    setEnableHook: (v: React.SetStateAction<boolean>) =>
      setField('enableHook', v),
    setHookMessage: (v: React.SetStateAction<string>) =>
      setField('hookMessage', v),
    setHookVariants: (v: React.SetStateAction<string[]>) =>
      setField('hookVariants', v),
    setHookMode: (v: React.SetStateAction<'ON_REPLY' | 'DELAY'>) =>
      setField('hookMode', v),
    setHookDelay: (v: React.SetStateAction<number>) => setField('hookDelay', v),
    setPreviewHookIdx: (v: React.SetStateAction<number>) =>
      setField('previewHookIdx', v),
    setPreviewBodyIdx: (v: React.SetStateAction<number>) =>
      setField('previewBodyIdx', v),
    textareaRef,
    hookTextareaRef,
    handleNewTemplate: () => setEditor(createNewEditorState()),
    handleEditTemplate: (tmpl: Template) =>
      setEditor(createEditEditorState(tmpl)),
    handleDeleteTemplate,
    handleSubmit,
    injectVariable,
  };
}
