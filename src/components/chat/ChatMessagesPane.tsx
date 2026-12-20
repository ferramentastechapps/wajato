'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, Loader2, MessageSquare } from 'lucide-react';
import { ChatComposer } from './ChatComposer';
import type { TrialFeedbackState } from './ChatComposerPopovers';
import type { AudioRecorderControls } from './useAudioRecorder';
import { ChatEmptyState } from './ChatEmptyState';
import { ChatHeaderBar } from './ChatHeaderBar';
import { ChatMessageBubble } from './ChatMessageBubble';
import { DateSep } from './ChatPrimitives';
import { CHAT_COLORS } from './chat-styles';
import {
  dateLabel,
  type Chat,
  type CrmContactData,
  type CrmStage,
  type GroupMember,
  type LightboxMedia,
  type Message,
  type QuickTemplate,
} from './chat-types';

interface ChatMessagesPaneProps {
  selChat: Chat | null;
  selInstance: string;
  chats: Chat[];
  messages: Message[];
  loadingMsgs: boolean;
  sidebarCollapsed: boolean;
  onToggleSidebarOrBack: () => void;
  showInfo: boolean;
  onToggleInfo: () => void;
  crmData: CrmContactData | null;
  crmStages: CrmStage[];
  groupMembers: GroupMember[];
  newMsg: string;
  onNewMsgChange: (value: string) => void;
  onSelectTemplate?: (body: string, template?: QuickTemplate) => void;
  replyTo: Message | null;
  onReplyTo: (msg: Message | null) => void;
  showEmoji: boolean;
  onToggleEmoji: () => void;
  onCloseEmoji: () => void;
  showQuickReplies: boolean;
  onToggleQuickReplies: () => void;
  onCloseQuickReplies: () => void;
  showTrialPopover: boolean;
  onToggleTrialPopover: () => void;
  onCloseTrialPopover: () => void;
  generatingTrial: boolean;
  trialFeedback: TrialFeedbackState | null;
  onClearTrialFeedback: () => void;
  onGenerateTrial: (app: string, force?: boolean) => Promise<boolean>;
  quickSearch: string;
  onQuickSearchChange: (value: string) => void;
  templates: QuickTemplate[];
  sending: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  msgEndRef: React.RefObject<HTMLDivElement | null>;
  msgAreaRef: React.RefObject<HTMLDivElement | null>;
  onAttachClick: () => void;
  onSend: (e?: React.FormEvent) => void;
  audioRecorder: AudioRecorderControls;
  onSendRecordedAudio: () => void;
  onOpenLightbox: (media: LightboxMedia) => void;
  onOpenDirectChat: (phone: string, name: string) => void;
  onContextMenu: (ctx: { x: number; y: number; msg: Message } | null) => void;
  onCopy: (text: string) => void;
}

export function ChatMessagesPane(props: ChatMessagesPaneProps) {
  const {
    selChat,
    selInstance,
    chats,
    messages,
    loadingMsgs,
    onReplyTo,
    inputRef,
    msgEndRef,
    msgAreaRef,
    onOpenLightbox,
    onOpenDirectChat,
    onContextMenu,
    onCopy,
  } = props;
  const C = CHAT_COLORS;
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const grouped = useMemo(() => {
    const groups: { label: string; msgs: Message[] }[] = [];
    let cur = '';
    messages.forEach((m) => {
      const lbl = m.messageTimestamp ? dateLabel(m.messageTimestamp) : '';
      if (lbl !== cur) {
        cur = lbl;
        groups.push({ label: lbl, msgs: [m] });
      } else {
        groups[groups.length - 1].msgs.push(m);
      }
    });
    return groups;
  }, [messages]);

  if (!selChat) {
    return <ChatEmptyState chats={chats} />;
  }

  const isGroup = selChat.id.endsWith('@g.us');
  const mediaUrl = (msg: Message) => {
    if (msg.mediaUrl) return msg.mediaUrl;
    const instName = selChat.instanceName || selInstance || 'all';
    return `/api/chat/media?instanceName=${instName}&messageId=${msg.key.id}&fromMe=${msg.key.fromMe}&remoteJid=${selChat.id}`;
  };

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minWidth: 0,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <ChatHeaderBar
        selChat={selChat}
        sidebarCollapsed={props.sidebarCollapsed}
        onToggleSidebarOrBack={props.onToggleSidebarOrBack}
        showInfo={props.showInfo}
        onToggleInfo={props.onToggleInfo}
        crmData={props.crmData}
        crmStages={props.crmStages}
        groupMembers={props.groupMembers}
      />

      <div
        ref={msgAreaRef}
        className="wa-messages"
        onScroll={() => {
          const a = msgAreaRef.current;
          if (a) {
            setShowScrollBtn(
              a.scrollHeight - a.scrollTop - a.clientHeight > 180
            );
          }
        }}
        onClick={() => onContextMenu(null)}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '0.85rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1px',
          minHeight: 0,
          backgroundImage:
            'radial-gradient(circle, rgba(255,255,255,0.022) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          backgroundColor: C.bg,
        }}
      >
        {loadingMsgs && messages.length === 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              gap: 10,
              color: 'rgba(255,255,255,0.28)',
            }}
          >
            <Loader2
              className="animate-spin"
              size={26}
              style={{ color: C.green }}
            />
            <span style={{ fontSize: '0.8rem' }}>
              Carregando histórico de mensagens...
            </span>
          </div>
        ) : messages.length === 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: 'rgba(255,255,255,0.25)',
              gap: 8,
            }}
          >
            <MessageSquare size={32} />
            <span style={{ fontSize: '0.82rem' }}>
              Sem mensagens anteriores. Envie uma mensagem para iniciar o
              atendimento!
            </span>
          </div>
        ) : (
          grouped.map((group, gi) => (
            <div key={gi}>
              {group.label && <DateSep label={group.label} />}
              {group.msgs.map((msg, mi) => (
                <ChatMessageBubble
                  key={msg.key.id || `${gi}-${mi}`}
                  msg={msg}
                  prev={mi > 0 ? group.msgs[mi - 1] : null}
                  next={mi < group.msgs.length - 1 ? group.msgs[mi + 1] : null}
                  isGroup={isGroup}
                  mediaUrl={mediaUrl}
                  onOpenLightbox={onOpenLightbox}
                  onOpenDirectChat={onOpenDirectChat}
                  onReply={(m) => {
                    onReplyTo(m);
                    inputRef.current?.focus();
                  }}
                  onCopy={onCopy}
                  onContextMenu={onContextMenu}
                />
              ))}
            </div>
          ))
        )}
        <div ref={msgEndRef} />
      </div>

      {showScrollBtn && (
        <button
          type="button"
          onClick={() =>
            msgEndRef.current?.scrollIntoView({ behavior: 'smooth' })
          }
          style={{
            position: 'absolute',
            bottom: props.replyTo ? 135 : 80,
            right: 20,
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: 'none',
            background: '#26282D',
            color: 'white',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
            zIndex: 10,
            transition: 'transform 0.15s',
          }}
        >
          <ChevronDown size={18} />
        </button>
      )}

      <ChatComposer
        selChat={selChat}
        newMsg={props.newMsg}
        onNewMsgChange={props.onNewMsgChange}
        onSelectTemplate={props.onSelectTemplate}
        replyTo={props.replyTo}
        onClearReply={() => onReplyTo(null)}
        showEmoji={props.showEmoji}
        onToggleEmoji={props.onToggleEmoji}
        onCloseEmoji={props.onCloseEmoji}
        showQuickReplies={props.showQuickReplies}
        onToggleQuickReplies={props.onToggleQuickReplies}
        onCloseQuickReplies={props.onCloseQuickReplies}
        showTrialPopover={props.showTrialPopover}
        onToggleTrialPopover={props.onToggleTrialPopover}
        onCloseTrialPopover={props.onCloseTrialPopover}
        generatingTrial={props.generatingTrial}
        trialFeedback={props.trialFeedback}
        onClearTrialFeedback={props.onClearTrialFeedback}
        onGenerateTrial={props.onGenerateTrial}
        quickSearch={props.quickSearch}
        onQuickSearchChange={props.onQuickSearchChange}
        templates={props.templates}
        sending={props.sending}
        inputRef={inputRef}
        onAttachClick={props.onAttachClick}
        onSend={props.onSend}
        audioRecorder={props.audioRecorder}
        onSendRecordedAudio={props.onSendRecordedAudio}
      />
    </div>
  );
}
