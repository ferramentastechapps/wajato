'use client';

import type React from 'react';
import { useRef, useState } from 'react';
import type { Chat, Message, QuickTemplate } from './chat-types';
import { useAudioRecorder } from './useAudioRecorder';

interface UseChatActionsArgs {
  selChat: Chat | null;
  selInstance: string;
  setSelChat: React.Dispatch<React.SetStateAction<Chat | null>>;
  setChats: React.Dispatch<React.SetStateAction<Chat[]>>;
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  setShowInfo: React.Dispatch<React.SetStateAction<boolean>>;
  msgEndRef: React.RefObject<HTMLDivElement | null>;
  onChatbotPaused?: (pausedUntil: string | null) => void;
}

export function useChatActions({
  selChat,
  selInstance,
  setSelChat,
  setChats,
  setMessages,
  setShowInfo,
  msgEndRef,
  onChatbotPaused,
}: UseChatActionsArgs) {
  const [newMsg, setNewMsgState] = useState('');
  const selectedTemplateRef = useRef<{ name: string } | null>(null);
  const setNewMsg = (value: string) => {
    if (!value.trim()) {
      selectedTemplateRef.current = null;
    }
    setNewMsgState(value);
  };
  const selectQuickTemplate = (body: string, template?: QuickTemplate) => {
    selectedTemplateRef.current = template ? { name: template.name } : null;
    setNewMsgState(body);
  };
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [sending, setSending] = useState(false);
  const [generatingTrial, setGeneratingTrial] = useState(false);
  const [trialFeedback, setTrialFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    alreadyExists?: boolean;
    app?: string;
  } | null>(null);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState('');
  const [attachmentCaption, setAttachmentCaption] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const audioRecorder = useAudioRecorder(selChat?.id);

  const openDirectChat = (phone: string, name: string) => {
    const jid = phone.includes('@') ? phone : `${phone}@s.whatsapp.net`;
    const numberOnly = jid.split('@')[0];
    const mockChat: Chat = {
      id: jid,
      name: name && !name.includes('@') ? name : `+${numberOnly}`,
      phoneNumber: numberOnly,
      unreadCount: 0,
      conversationTimestamp: Math.floor(Date.now() / 1000),
      lastMessage: '',
      instanceName:
        selChat?.instanceName ||
        (selInstance !== 'all' ? selInstance : undefined),
    };
    setChats((prev) =>
      prev.some((c) => c.id === jid) ? prev : [mockChat, ...prev]
    );
    setSelChat(mockChat);
    setShowInfo(false);
  };

  const handleGenerateTrial = async (
    app: string = 'zuxo',
    force: boolean = false
  ): Promise<boolean> => {
    if (!selChat || generatingTrial) return false;
    setGeneratingTrial(true);
    setTrialFeedback(null);
    const instName = selChat.instanceName || selInstance || 'all';
    try {
      const res = await fetch('/api/chat/generate-trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: instName,
          remoteJid: selChat.id,
          app,
          force,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (typeof data.chatbotPausedUntil === 'string') {
          onChatbotPaused?.(data.chatbotPausedUntil);
        }

        setTrialFeedback({
          type: 'error',
          text: data.error || 'Não foi possível gerar o teste.',
          alreadyExists: Boolean(data.alreadyExists),
          app,
        });
        return false;
      }

      if (data.message) {
        const sentMsg: Message = {
          key: {
            id: data.messageId || Math.random().toString(),
            fromMe: true,
            remoteJid: selChat.id,
          },
          message: { conversation: data.message },
          messageTimestamp: Math.floor(Date.now() / 1000),
          status: 'SENT',
        };
        setMessages((p) => [...p, sentMsg]);
        setTimeout(
          () => msgEndRef.current?.scrollIntoView({ behavior: 'smooth' }),
          50
        );
      }

      if (typeof data.chatbotPausedUntil === 'string') {
        onChatbotPaused?.(data.chatbotPausedUntil);
      }

      setTrialFeedback({
        type: 'success',
        text: 'Teste grátis gerado e enviado!',
      });
      setTimeout(() => {
        setTrialFeedback((prev) => (prev?.type === 'success' ? null : prev));
      }, 4000);
      return true;
    } catch (err) {
      console.error('Erro ao gerar teste grátis:', err);
      setTrialFeedback({
        type: 'error',
        text: 'Erro de conexão ao gerar teste grátis.',
        app,
      });
      return false;
    } finally {
      setGeneratingTrial(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selChat || !newMsg.trim() || sending) return;
    const txt = newMsg;
    const testeMatch = txt.trim().match(/^\/teste(?:\s+(.+))?$/i);
    if (testeMatch && !selChat.id.endsWith('@g.us')) {
      setNewMsg('');
      setReplyTo(null);
      await handleGenerateTrial(testeMatch[1]?.trim() || 'zuxo');
      return;
    }
    const reply = replyTo;
    const activeTemplate = selectedTemplateRef.current;
    selectedTemplateRef.current = null;
    setNewMsg('');
    setReplyTo(null);
    setSending(true);
    const instName = selChat.instanceName || selInstance || 'all';
    const temp: Message = {
      key: {
        id: Math.random().toString(),
        fromMe: true,
        remoteJid: selChat.id,
      },
      message: { conversation: txt },
      messageTimestamp: Math.floor(Date.now() / 1000),
      status: 'PENDING',
    };
    setMessages((p) => [...p, temp]);
    setTimeout(
      () => msgEndRef.current?.scrollIntoView({ behavior: 'smooth' }),
      50
    );
    try {
      const sendRes = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: instName,
          remoteJid: selChat.id,
          message: txt,
          quotedMessageId: reply?.key.id,
          quotedMessage: reply?.message,
          ...(activeTemplate
            ? { isTemplate: true, templateName: activeTemplate.name }
            : {}),
        }),
      });
      if (sendRes.ok) {
        const sendData = await sendRes.json().catch(() => ({}));
        if (
          typeof sendData.chatbotPausedUntil === 'string' ||
          sendData.chatbotPausedUntil === null
        ) {
          onChatbotPaused?.(sendData.chatbotPausedUntil);
        }
      }
    } catch (err) {
      console.error('Erro ao enviar mensagem:', err);
    } finally {
      setSending(false);
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentFile(file);
    setAttachmentCaption('');
    if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
      const reader = new FileReader();
      reader.onload = () => setAttachmentPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setAttachmentPreview('');
    }
  };

  const handleSendAttachment = async () => {
    if (!attachmentFile || !selChat || uploadingAttachment) return;
    setUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append('file', attachmentFile);
      const res = await fetch('/api/uploads', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.message || 'Erro ao enviar arquivo.');
        return;
      }
      const uploadData = await res.json();
      const mediaUrl = uploadData.publicUrl || uploadData.relativeUrl;
      let mediaType = 'document';
      if (attachmentFile.type.startsWith('image/')) mediaType = 'image';
      else if (attachmentFile.type.startsWith('video/')) mediaType = 'video';
      else if (attachmentFile.type.startsWith('audio/')) mediaType = 'audio';

      const instName = selChat.instanceName || selInstance || 'all';
      const sendRes = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: instName,
          remoteJid: selChat.id,
          mediaUrl,
          mediaType,
          message: attachmentCaption,
        }),
      });
      if (sendRes.ok) {
        const sendData = await sendRes.json().catch(() => ({}));
        if (typeof sendData.chatbotPausedUntil === 'string') {
          onChatbotPaused?.(sendData.chatbotPausedUntil);
        }
      }
      setAttachmentFile(null);
      setAttachmentPreview('');
      setAttachmentCaption('');

      const r = await fetch(
        `/api/chat/messages?instanceName=${instName}&remoteJid=${selChat.id}`
      );
      if (r.ok) {
        const d = await r.json();
        setMessages(Array.isArray(d) ? d.reverse() : []);
      }
    } catch (err) {
      console.error('Erro ao enviar anexo:', err);
      alert('Erro de conexão ao enviar anexo.');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleSendRecordedAudio = async () => {
    if (!selChat) return;
    await audioRecorder.sendAudio(async (blob) => {
      const ext = blob.type.includes('ogg')
        ? 'ogg'
        : blob.type.includes('mp4')
          ? 'm4a'
          : 'webm';
      const file = new File([blob], `gravacao_${Date.now()}.${ext}`, {
        type: blob.type || 'audio/webm',
      });
      const formData = new FormData();
      formData.append('file', file);
      formData.append('convertToOgg', 'true');

      const res = await fetch('/api/uploads', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.message || 'Erro ao enviar áudio.');
        return;
      }
      const uploadData = await res.json();
      const mediaUrl = uploadData.relativeUrl || uploadData.url;
      const instName = selChat.instanceName || selInstance || 'all';
      const sendRes = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: instName,
          remoteJid: selChat.id,
          mediaUrl,
          mediaType: 'audio',
          message: '',
        }),
      });
      if (!sendRes.ok) {
        const err = await sendRes.json().catch(() => ({}));
        alert(err.error || 'Erro ao enviar áudio para o WhatsApp.');
        return;
      }
      const sendData = await sendRes.json().catch(() => ({}));
      if (typeof sendData.chatbotPausedUntil === 'string') {
        onChatbotPaused?.(sendData.chatbotPausedUntil);
      }

      const r = await fetch(
        `/api/chat/messages?instanceName=${instName}&remoteJid=${selChat.id}`
      );
      if (r.ok) {
        const d = await r.json();
        setMessages(Array.isArray(d) ? d.reverse() : []);
      }
      setTimeout(
        () => msgEndRef.current?.scrollIntoView({ behavior: 'smooth' }),
        50
      );
    });
  };

  return {
    newMsg,
    setNewMsg,
    selectQuickTemplate,
    replyTo,
    setReplyTo,
    sending,
    generatingTrial,
    trialFeedback,
    setTrialFeedback,
    handleGenerateTrial,
    attachmentFile,
    setAttachmentFile,
    attachmentPreview,
    attachmentCaption,
    setAttachmentCaption,
    uploadingAttachment,
    openDirectChat,
    handleSend,
    handleFileSelected,
    handleSendAttachment,
    audioRecorder,
    handleSendRecordedAudio,
  };
}
