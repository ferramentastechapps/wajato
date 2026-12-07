'use client';

import type React from 'react';
import { useState } from 'react';
import type { Chat, Message } from './chat-types';

interface UseChatActionsArgs {
  selChat: Chat | null;
  selInstance: string;
  setSelChat: React.Dispatch<React.SetStateAction<Chat | null>>;
  setChats: React.Dispatch<React.SetStateAction<Chat[]>>;
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  setShowInfo: React.Dispatch<React.SetStateAction<boolean>>;
  msgEndRef: React.RefObject<HTMLDivElement | null>;
}

export function useChatActions({
  selChat,
  selInstance,
  setSelChat,
  setChats,
  setMessages,
  setShowInfo,
  msgEndRef,
}: UseChatActionsArgs) {
  const [newMsg, setNewMsg] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [sending, setSending] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState('');
  const [attachmentCaption, setAttachmentCaption] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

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

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selChat || !newMsg.trim() || sending) return;
    const txt = newMsg;
    const reply = replyTo;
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
      await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: instName,
          remoteJid: selChat.id,
          message: txt,
          quotedMessageId: reply?.key.id,
          quotedMessage: reply?.message,
        }),
      });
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
      await fetch('/api/chat/send', {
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

  return {
    newMsg,
    setNewMsg,
    replyTo,
    setReplyTo,
    sending,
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
  };
}
