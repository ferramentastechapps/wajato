'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Columns, UserPlus, X } from 'lucide-react';
import { ChatCrmFunnelCards } from './ChatCrmFunnelCards';
import { ChatCrmNotesTagsCards } from './ChatCrmNotesTagsCards';
import { ChatGroupMembersList } from './ChatGroupMembersList';
import { Avatar } from './ChatPrimitives';
import { CHAT_COLORS } from './chat-styles';
import {
  chatDisplayName,
  type Chat,
  type CrmContactData,
  type CrmStage,
  type GroupMember,
  type WhatsAppInstance,
} from './chat-types';

interface ChatCrmDrawerProps {
  selChat: Chat;
  selInstance: string;
  instances: WhatsAppInstance[];
  messagesCount: number;
  isGroup: boolean;
  onClose: () => void;
  crmToast: string;
  crmStages: CrmStage[];
  crmData: CrmContactData | null;
  savingCrm: boolean;
  valueDraft: number | '';
  onValueDraftChange: (v: number | '') => void;
  notesDraft: string;
  onNotesDraftChange: (v: string) => void;
  newTagInput: string;
  onNewTagInputChange: (v: string) => void;
  onUpdateStage: (stageId: string | null) => void;
  onUpdatePreferredInstance: (instanceName: string | null) => void;
  onSaveValue: () => void;
  onSaveNotes: () => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  onToggleOptOut: () => void;
  onPauseChatbot: (minutes: number | null) => void;
  onOpenEditContact: (phone: string, name: string) => void;
  groupMembers: GroupMember[];
  loadingMembers: boolean;
  onOpenDirectChat: (phone: string, name: string) => void;
}

export function ChatCrmDrawer(props: ChatCrmDrawerProps) {
  const { selChat, selInstance, messagesCount, isGroup, onClose, crmToast } =
    props;
  const router = useRouter();
  const C = CHAT_COLORS;
  const displayName = chatDisplayName(selChat);

  return (
    <div
      className="chat-info-drawer"
      style={{
        width: 350,
        background: '#0d1b22',
        borderLeft: '1px solid rgba(255,255,255,0.06)',
        display: 'flex',
        flexDirection: 'column',
        animation: 'wa-slideRight 0.22s ease',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          padding: '0.9rem 1.1rem',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span
          style={{
            fontSize: '0.88rem',
            fontWeight: 600,
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Columns size={16} color={C.green} />
          Inteligência CRM & Lead
        </span>
        <button
          type="button"
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'rgba(255,255,255,0.45)',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <X size={16} />
        </button>
      </div>

      <div
        className="custom-scrollbar"
        style={{ flex: 1, overflowY: 'auto', padding: '1.25rem 1.1rem' }}
      >
        {crmToast && (
          <div
            style={{
              padding: '0.45rem 0.8rem',
              background: 'rgba(59, 130, 246,0.15)',
              border: '1px solid rgba(59, 130, 246,0.3)',
              borderRadius: 8,
              color: '#3b82f6',
              fontSize: '0.78rem',
              fontWeight: 600,
              textAlign: 'center',
              marginBottom: '1rem',
              animation: 'wa-fadeUp 0.2s ease',
            }}
          >
            {crmToast}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '1.25rem',
          }}
        >
          <Avatar name={displayName} src={selChat.profilePicUrl} size={76} />
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                fontWeight: 700,
                fontSize: '1rem',
                color: 'white',
                marginBottom: 3,
              }}
            >
              {displayName}
            </div>
            <div
              style={{
                fontSize: '0.76rem',
                color: 'rgba(255,255,255,0.45)',
                fontFamily: 'monospace',
              }}
            >
              {isGroup
                ? '👥 Grupo do WhatsApp'
                : `+${selChat.phoneNumber || selChat.id.split('@')[0]}`}
            </div>
          </div>
        </div>

        {!isGroup && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              marginBottom: '1.25rem',
            }}
          >
            <ChatCrmFunnelCards
              crmStages={props.crmStages}
              crmData={props.crmData}
              instances={props.instances}
              savingCrm={props.savingCrm}
              valueDraft={props.valueDraft}
              onValueDraftChange={props.onValueDraftChange}
              onUpdateStage={props.onUpdateStage}
              onUpdatePreferredInstance={props.onUpdatePreferredInstance}
              onSaveValue={props.onSaveValue}
              onPauseChatbot={props.onPauseChatbot}
            />
            <ChatCrmNotesTagsCards
              crmData={props.crmData}
              savingCrm={props.savingCrm}
              notesDraft={props.notesDraft}
              onNotesDraftChange={props.onNotesDraftChange}
              newTagInput={props.newTagInput}
              onNewTagInputChange={props.onNewTagInputChange}
              onSaveNotes={props.onSaveNotes}
              onAddTag={props.onAddTag}
              onRemoveTag={props.onRemoveTag}
              onToggleOptOut={props.onToggleOptOut}
              onOpenKanban={() => {
                const num = selChat.phoneNumber || selChat.id.split('@')[0];
                router.push(`/crm?search=${num.replace(/\D/g, '')}`);
              }}
            />
          </div>
        )}

        <div
          style={{
            background: 'rgba(255,255,255,0.02)',
            borderRadius: 10,
            overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.04)',
            marginBottom: '1rem',
          }}
        >
          {[
            {
              label: 'Número / JID',
              value: selChat.phoneNumber
                ? `+${selChat.phoneNumber}`
                : selChat.id.split('@')[0],
            },
            {
              label: 'Chip Conectado',
              value: selChat.instanceName || selInstance || 'Todas',
            },
            { label: 'Tipo de Chat', value: isGroup ? 'Grupo' : 'Individual' },
            { label: 'Total de Mensagens', value: String(messagesCount) },
          ].map((row, i, arr) => (
            <div
              key={i}
              style={{
                padding: '0.55rem 0.85rem',
                borderBottom:
                  i < arr.length - 1
                    ? '1px solid rgba(255,255,255,0.03)'
                    : 'none',
              }}
            >
              <div
                style={{
                  fontSize: '0.62rem',
                  color: 'rgba(255,255,255,0.35)',
                  marginBottom: 2,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                {row.label}
              </div>
              <div
                style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.65)' }}
              >
                {row.value}
              </div>
            </div>
          ))}
        </div>

        {!isGroup && (
          <button
            type="button"
            onClick={() => {
              const numberOnly =
                selChat.phoneNumber || selChat.id.split('@')[0];
              const initialName =
                selChat.name && !selChat.name.includes('@') ? selChat.name : '';
              props.onOpenEditContact(numberOnly, initialName);
            }}
            style={{
              width: '100%',
              padding: '0.55rem',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: 'rgba(255,255,255,0.6)',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <UserPlus size={14} />
            Editar Dados Cadastrais
          </button>
        )}

        {isGroup && (
          <ChatGroupMembersList
            groupMembers={props.groupMembers}
            loadingMembers={props.loadingMembers}
            onOpenDirectChat={props.onOpenDirectChat}
          />
        )}
      </div>
    </div>
  );
}
