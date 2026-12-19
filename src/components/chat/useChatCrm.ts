'use client';

import { useState } from 'react';
import type { Chat, CrmContactData } from './chat-types';

function extractCleanPhone(chat: Chat): string {
  const raw = chat.phoneNumber || chat.id.split('@')[0];
  return raw.replace(/\D/g, '');
}

export function useChatCrm(selChat: Chat | null) {
  const [crmData, setCrmData] = useState<CrmContactData | null>(null);
  const [loadingCrm, setLoadingCrm] = useState(false);
  const [savingCrm, setSavingCrm] = useState(false);
  const [crmToast, setCrmToast] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [valueDraft, setValueDraft] = useState<number | ''>('');

  const showToast = (msg: string) => {
    setCrmToast(msg);
    setTimeout(() => setCrmToast(''), 3000);
  };

  const loadChatCrmData = async (chat: Chat) => {
    const raw =
      chat.phoneNumber ||
      (chat.id && !chat.id.endsWith('@g.us') ? chat.id.split('@')[0] : '');
    const clean = raw.replace(/\D/g, '');
    if (!clean || chat.id.endsWith('@g.us')) {
      setCrmData(null);
      return;
    }
    setLoadingCrm(true);
    try {
      const res = await fetch(`/api/contacts?search=${clean}`);
      if (res.ok) {
        const data = await res.json();
        const found = data.contacts?.find((c: { phone: string }) => {
          const cp = c.phone.replace(/\D/g, '');
          return cp === clean || cp.endsWith(clean) || clean.endsWith(cp);
        });
        if (found) {
          setCrmData({
            id: found.id,
            stageId: found.stageId || null,
            value: found.value || 0,
            notes: found.notes || '',
            tags: found.tags || [],
            optOut: found.optOut || false,
            chatbotPausedUntil: found.chatbotPausedUntil || null,
            preferredInstanceName: found.preferredInstanceName || null,
          });
          setNotesDraft(found.notes || '');
          setValueDraft(found.value ?? '');
        } else {
          setCrmData({
            stageId: null,
            value: 0,
            notes: '',
            tags: [],
            optOut: false,
            chatbotPausedUntil: null,
            preferredInstanceName: null,
          });
          setNotesDraft('');
          setValueDraft('');
        }
      }
    } catch (err) {
      console.error('Erro ao buscar dados do CRM:', err);
    } finally {
      setLoadingCrm(false);
    }
  };

  const saveCrmFields = async (
    overrides: Partial<{
      stageId: string | null;
      value: number;
      tags: string[];
      notes: string | null;
      preferredInstanceName: string | null;
    }>,
    patchLocal: Partial<CrmContactData>,
    toastMessage: string
  ) => {
    if (!selChat) return;
    const clean = extractCleanPhone(selChat);
    setSavingCrm(true);
    try {
      const res = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: crmData?.id ? 'UPDATE_CONTACT' : 'QUICK_ADD_LEAD',
          contactId: crmData?.id,
          phone: clean,
          name:
            selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          stageId:
            overrides.stageId !== undefined
              ? overrides.stageId
              : crmData?.stageId || null,
          value:
            overrides.value !== undefined
              ? overrides.value
              : valueDraft === ''
                ? 0
                : Number(valueDraft),
          tags:
            overrides.tags !== undefined ? overrides.tags : crmData?.tags || [],
          notes:
            overrides.notes !== undefined
              ? overrides.notes
              : notesDraft || null,
          ...(overrides.preferredInstanceName !== undefined
            ? { preferredInstanceName: overrides.preferredInstanceName }
            : {}),
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setCrmData((prev) => ({
          ...(prev || {}),
          id: d.contact?.id || prev?.id,
          ...patchLocal,
        }));
        showToast(toastMessage);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCrm(false);
    }
  };

  const handleUpdateCrmStage = (newStageId: string | null) =>
    saveCrmFields(
      { stageId: newStageId },
      { stageId: newStageId },
      'Estágio atualizado no CRM!'
    );

  const handleSaveCrmValue = () => {
    const val = valueDraft === '' ? 0 : Number(valueDraft);
    return saveCrmFields(
      { value: val },
      { value: val },
      'Valor de oportunidade salvo!'
    );
  };

  const handleSaveCrmNotes = () =>
    saveCrmFields(
      { notes: notesDraft },
      { notes: notesDraft },
      'Anotação interna salva!'
    );

  const handleAddCrmTag = async () => {
    if (!newTagInput.trim() || !selChat) return;
    const t = newTagInput.trim();
    const curTags = crmData?.tags || [];
    if (curTags.includes(t)) {
      setNewTagInput('');
      return;
    }
    const nextTags = [...curTags, t];
    setNewTagInput('');
    await saveCrmFields(
      { tags: nextTags },
      { tags: nextTags },
      'Tag adicionada!'
    );
  };

  const handleRemoveCrmTag = (tagToRemove: string) => {
    const nextTags = (crmData?.tags || []).filter((t) => t !== tagToRemove);
    return saveCrmFields(
      { tags: nextTags },
      { tags: nextTags },
      'Tag removida!'
    );
  };

  const handleUpdatePreferredInstance = (nextInstanceName: string | null) =>
    saveCrmFields(
      { preferredInstanceName: nextInstanceName },
      { preferredInstanceName: nextInstanceName },
      nextInstanceName
        ? `Notificações definidas para ${nextInstanceName}!`
        : 'Chip de notificações definido para Automático!'
    );

  const handleToggleOptOut = async () => {
    if (!selChat) return;
    const nextVal = !crmData?.optOut;
    const clean = extractCleanPhone(selChat);
    try {
      await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: clean,
          name:
            selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          optOut: nextVal,
        }),
      });
      setCrmData((prev) => (prev ? { ...prev, optOut: nextVal } : null));
      showToast(nextVal ? 'Lead marcado com Opt-Out' : 'Opt-out desativado');
    } catch (err) {
      console.error(err);
    }
  };

  const handlePauseChatbot = async (durationMinutes: number | null) => {
    if (!selChat) return;
    const clean = extractCleanPhone(selChat);
    let pausedUntil: string | null = null;
    if (durationMinutes !== null) {
      const d = new Date();
      d.setMinutes(d.getMinutes() + durationMinutes);
      pausedUntil = d.toISOString();
    }
    setSavingCrm(true);
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: clean,
          name:
            selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          chatbotPausedUntil: pausedUntil,
        }),
      });
      if (res.ok) {
        setCrmData((prev) =>
          prev ? { ...prev, chatbotPausedUntil: pausedUntil } : null
        );
        showToast(
          pausedUntil
            ? `IA pausada por ${durationMinutes} minutos`
            : 'IA reativada com sucesso!'
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCrm(false);
    }
  };

  const applyLocalChatbotPause = (pausedUntil: string | null) => {
    setCrmData((prev) =>
      prev
        ? { ...prev, chatbotPausedUntil: pausedUntil }
        : {
            stageId: null,
            value: 0,
            notes: '',
            tags: [],
            optOut: false,
            chatbotPausedUntil: pausedUntil,
            preferredInstanceName: null,
          }
    );
  };

  return {
    crmData,
    loadingCrm,
    savingCrm,
    crmToast,
    newTagInput,
    setNewTagInput,
    notesDraft,
    setNotesDraft,
    valueDraft,
    setValueDraft,
    loadChatCrmData,
    handleUpdateCrmStage,
    handleSaveCrmValue,
    handleSaveCrmNotes,
    handleAddCrmTag,
    handleRemoveCrmTag,
    handleUpdatePreferredInstance,
    handleToggleOptOut,
    handlePauseChatbot,
    applyLocalChatbotPause,
  };
}
