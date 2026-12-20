'use client';

import React, { useEffect, useRef, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { AttachmentPreviewModal } from '@/components/chat/AttachmentPreviewModal';
import { ChatCrmDrawer } from '@/components/chat/ChatCrmDrawer';
import { ChatMessagesPane } from '@/components/chat/ChatMessagesPane';
import { ChatSidebar } from '@/components/chat/ChatSidebar';
import { EditContactModal } from '@/components/chat/EditContactModal';
import { LightboxModal } from '@/components/chat/LightboxModal';
import { MessageContextMenu } from '@/components/chat/MessageContextMenu';
import { StatusModal } from '@/components/chat/StatusModal';
import { CHAT_COLORS, CHAT_PAGE_CSS } from '@/components/chat/chat-styles';
import type {
  Chat,
  LightboxMedia,
  Message,
} from '@/components/chat/chat-types';
import { useChatActions } from '@/components/chat/useChatActions';
import { useChatCrm } from '@/components/chat/useChatCrm';
import { useChatData } from '@/components/chat/useChatData';

export default function ChatPage() {
  const C = CHAT_COLORS;

  const [selChat, setSelChat] = useState<Chat | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<
    'all' | 'unread' | 'groups' | 'ai' | 'replied'
  >('all');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{
    x: number;
    y: number;
    msg: Message;
  } | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState<LightboxMedia | null>(
    null
  );
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [editContactTarget, setEditContactTarget] = useState<{
    phone: string;
    name: string;
  } | null>(null);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [showTrialPopover, setShowTrialPopover] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const msgEndRef = useRef<HTMLDivElement>(null);
  const msgAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const prevMsgLen = useRef(0);

  const crm = useChatCrm(selChat);
  const openChatRef = useRef<(chat: Chat) => void>(() => {});
  const data = useChatData(selChat, showInfo, (chat) =>
    openChatRef.current(chat)
  );
  const actions = useChatActions({
    selChat,
    selInstance: data.selInstance,
    setSelChat,
    setChats: data.setChats,
    setMessages: data.setMessages,
    setShowInfo,
    msgEndRef,
    onChatbotPaused: (pausedUntil) => {
      crm.applyLocalChatbotPause(pausedUntil);
      if (!selChat) return;
      data.setChats((prev) =>
        prev.map((c) =>
          c.id === selChat.id ? { ...c, chatbotPausedUntil: pausedUntil } : c
        )
      );
    },
  });

  const openChat = (chat: Chat) => {
    setSelChat(chat);
    setShowInfo(false);
    actions.setReplyTo(null);
    setShowEmoji(false);
    setShowQuickReplies(false);
    setShowTrialPopover(false);
    actions.setTrialFeedback(null);
    crm.loadChatCrmData(chat);
  };
  openChatRef.current = openChat;

  useEffect(() => {
    if (data.messages.length > prevMsgLen.current) {
      const area = msgAreaRef.current;
      if (area) {
        const near =
          area.scrollHeight - area.scrollTop - area.clientHeight < 200;
        if (near) msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
    prevMsgLen.current = data.messages.length;
  }, [data.messages]);

  useEffect(() => {
    const close = () => setCtxMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('[data-emoji-picker]') && !t.closest('[data-emoji-btn]')) {
        setShowEmoji(false);
      }
      if (
        !t.closest('[data-quick-replies]') &&
        !t.closest('[data-quick-btn]')
      ) {
        setShowQuickReplies(false);
      }
      if (
        !t.closest('[data-trial-popover]') &&
        !t.closest('[data-trial-btn]')
      ) {
        setShowTrialPopover(false);
      }
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const copy = (text: string) =>
    navigator.clipboard.writeText(text).catch(console.error);

  return (
    <AppLayout title="Conversas Chat" hideTitle hideStatusBadge>
      <style>{CHAT_PAGE_CSS}</style>
      <input
        type="file"
        ref={fileInputRef}
        onChange={actions.handleFileSelected}
        style={{ display: 'none' }}
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.xls,.xlsx"
      />
      <div
        className={`chat-override${selChat ? ' has-chat' : ''}`}
        style={{
          display: 'grid',
          gridTemplateColumns: sidebarCollapsed ? '0px 1fr' : '370px 1fr',
          height: 'calc(100vh - var(--header-height) - 1px)',
          overflow: 'hidden',
          background: C.bg,
          transition: 'grid-template-columns 0.3s ease',
        }}
      >
        <ChatSidebar
          instances={data.instances}
          selInstance={data.selInstance}
          onSelectInstance={data.setSelInstance}
          chats={data.chats}
          selChat={selChat}
          onOpenChat={openChat}
          search={search}
          onSearchChange={setSearch}
          filter={filter}
          onFilterChange={setFilter}
          loadingInstances={data.loadingInstances}
          loadingChats={data.loadingChats}
          sidebarCollapsed={sidebarCollapsed}
          onOpenStatusModal={() => setShowStatusModal(true)}
        />

        <div
          className="chat-main-pane"
          style={{
            display: 'flex',
            height: '100%',
            minWidth: 0,
            overflow: 'hidden',
          }}
        >
          <ChatMessagesPane
            selChat={selChat}
            selInstance={data.selInstance}
            chats={data.chats}
            messages={data.messages}
            loadingMsgs={data.loadingMsgs}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebarOrBack={() => {
              if (typeof window !== 'undefined' && window.innerWidth <= 768) {
                setSelChat(null);
              } else {
                setSidebarCollapsed(!sidebarCollapsed);
              }
            }}
            showInfo={showInfo}
            onToggleInfo={() => setShowInfo((v) => !v)}
            crmData={crm.crmData}
            crmStages={data.crmStages}
            groupMembers={data.groupMembers}
            newMsg={actions.newMsg}
            onNewMsgChange={actions.setNewMsg}
            onSelectTemplate={actions.selectQuickTemplate}
            replyTo={actions.replyTo}
            onReplyTo={actions.setReplyTo}
            showEmoji={showEmoji}
            onToggleEmoji={() => setShowEmoji((v) => !v)}
            onCloseEmoji={() => setShowEmoji(false)}
            showQuickReplies={showQuickReplies}
            onToggleQuickReplies={() => setShowQuickReplies((v) => !v)}
            onCloseQuickReplies={() => setShowQuickReplies(false)}
            showTrialPopover={showTrialPopover}
            onToggleTrialPopover={() => {
              actions.setTrialFeedback(null);
              setShowTrialPopover((v) => !v);
            }}
            onCloseTrialPopover={() => setShowTrialPopover(false)}
            generatingTrial={actions.generatingTrial}
            trialFeedback={actions.trialFeedback}
            onClearTrialFeedback={() => actions.setTrialFeedback(null)}
            onGenerateTrial={actions.handleGenerateTrial}
            quickSearch={quickSearch}
            onQuickSearchChange={setQuickSearch}
            templates={data.templates}
            sending={actions.sending}
            inputRef={inputRef}
            msgEndRef={msgEndRef}
            msgAreaRef={msgAreaRef}
            onAttachClick={() => fileInputRef.current?.click()}
            onSend={actions.handleSend}
            audioRecorder={actions.audioRecorder}
            onSendRecordedAudio={() => void actions.handleSendRecordedAudio()}
            onOpenLightbox={setLightboxMedia}
            onOpenDirectChat={actions.openDirectChat}
            onContextMenu={setCtxMenu}
            onCopy={copy}
          />

          {showInfo && selChat && (
            <ChatCrmDrawer
              selChat={selChat}
              selInstance={data.selInstance}
              instances={data.instances}
              messagesCount={data.messages.length}
              isGroup={selChat.id.endsWith('@g.us')}
              onClose={() => setShowInfo(false)}
              crmToast={crm.crmToast}
              crmStages={data.crmStages}
              crmData={crm.crmData}
              savingCrm={crm.savingCrm}
              valueDraft={crm.valueDraft}
              onValueDraftChange={crm.setValueDraft}
              notesDraft={crm.notesDraft}
              onNotesDraftChange={crm.setNotesDraft}
              newTagInput={crm.newTagInput}
              onNewTagInputChange={crm.setNewTagInput}
              onUpdateStage={crm.handleUpdateCrmStage}
              onUpdatePreferredInstance={crm.handleUpdatePreferredInstance}
              onSaveValue={crm.handleSaveCrmValue}
              onSaveNotes={crm.handleSaveCrmNotes}
              onAddTag={crm.handleAddCrmTag}
              onRemoveTag={crm.handleRemoveCrmTag}
              onToggleOptOut={crm.handleToggleOptOut}
              onPauseChatbot={crm.handlePauseChatbot}
              onOpenEditContact={(phone, name) =>
                setEditContactTarget({ phone, name })
              }
              groupMembers={data.groupMembers}
              loadingMembers={data.loadingMembers}
              onOpenDirectChat={actions.openDirectChat}
            />
          )}
        </div>

        {actions.attachmentFile && (
          <AttachmentPreviewModal
            attachmentFile={actions.attachmentFile}
            attachmentPreview={actions.attachmentPreview}
            attachmentCaption={actions.attachmentCaption}
            uploadingAttachment={actions.uploadingAttachment}
            onCaptionChange={actions.setAttachmentCaption}
            onClose={() => actions.setAttachmentFile(null)}
            onSend={actions.handleSendAttachment}
          />
        )}

        {lightboxMedia && (
          <LightboxModal
            media={lightboxMedia}
            onClose={() => setLightboxMedia(null)}
          />
        )}

        {ctxMenu && (
          <MessageContextMenu
            ctxMenu={ctxMenu}
            onReply={(m) => {
              actions.setReplyTo(m);
              inputRef.current?.focus();
            }}
            onCopy={copy}
            onClose={() => setCtxMenu(null)}
          />
        )}

        {showStatusModal && (
          <StatusModal
            selInstance={data.selInstance}
            instances={data.instances}
            onClose={() => setShowStatusModal(false)}
          />
        )}

        {editContactTarget && (
          <EditContactModal
            initialPhone={editContactTarget.phone}
            initialName={editContactTarget.name}
            onClose={() => setEditContactTarget(null)}
            onSaved={async (updatedName) => {
              setEditContactTarget(null);
              if (selChat) {
                setSelChat({
                  ...selChat,
                  name: updatedName || selChat.name,
                });
              }
              const r = await fetch(
                `/api/chat/chats?instanceName=${data.selInstance || 'all'}`
              );
              if (r.ok) data.setChats(await r.json());
            }}
          />
        )}
      </div>
    </AppLayout>
  );
}
