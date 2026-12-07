'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Columns, Info, MessageSquare } from 'lucide-react';
import { Avatar } from './ChatPrimitives';
import { CHAT_COLORS } from './chat-styles';
import {
  chatDisplayName,
  type Chat,
  type CrmContactData,
  type CrmStage,
  type GroupMember,
} from './chat-types';

export function ChatHeaderBar({
  selChat,
  sidebarCollapsed,
  onToggleSidebarOrBack,
  showInfo,
  onToggleInfo,
  crmData,
  crmStages,
  groupMembers,
}: {
  selChat: Chat;
  sidebarCollapsed: boolean;
  onToggleSidebarOrBack: () => void;
  showInfo: boolean;
  onToggleInfo: () => void;
  crmData: CrmContactData | null;
  crmStages: CrmStage[];
  groupMembers: GroupMember[];
}) {
  const router = useRouter();
  const C = CHAT_COLORS;
  const isGroup = selChat.id.endsWith('@g.us');
  const headerName = chatDisplayName(selChat);
  const activeStage = crmData?.stageId
    ? crmStages.find((s) => s.id === crmData.stageId)
    : undefined;

  return (
    <div
      className="wa-chat-header"
      style={{
        padding: '0.55rem 1.2rem',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: C.panel,
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={onToggleSidebarOrBack}
        title={
          sidebarCollapsed
            ? 'Abrir lista de conversas'
            : 'Fechar lista de conversas'
        }
        style={{
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 6,
          padding: '6px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'rgba(255,255,255,0.7)',
          transition: 'all 0.15s',
          marginRight: '0.75rem',
        }}
      >
        <MessageSquare size={16} />
      </button>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          cursor: 'pointer',
          flex: 1,
          minWidth: 0,
        }}
        onClick={onToggleInfo}
      >
        <Avatar name={headerName} src={selChat.profilePicUrl} size={38} />
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <h3
              style={{
                margin: 0,
                fontSize: '0.88rem',
                fontWeight: 600,
                color: 'white',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {headerName}
            </h3>
            {selChat.instanceName && (
              <span
                style={{
                  fontSize: '0.62rem',
                  padding: '1px 5px',
                  background: 'rgba(59, 130, 246,0.12)',
                  color: C.green,
                  borderRadius: 4,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {selChat.instanceName}
              </span>
            )}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.64rem',
              color: 'rgba(255,255,255,0.35)',
            }}
          >
            <span>
              {isGroup
                ? `Grupo • ${groupMembers.length ? `${groupMembers.length} membros` : 'toque para detalhes'}`
                : selChat.phoneNumber
                  ? `+${selChat.phoneNumber}`
                  : selChat.id.split('@')[0]}
            </span>
            {activeStage && (
              <span
                style={{
                  color: activeStage.color || '#60a5fa',
                  fontWeight: 600,
                }}
              >
                • {activeStage.name}
              </span>
            )}
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          gap: '0.6rem',
          color: 'rgba(255,255,255,0.48)',
          flexShrink: 0,
          alignItems: 'center',
        }}
      >
        <button
          type="button"
          title="Abrir no Kanban Comercial"
          onClick={() => {
            const num = selChat.phoneNumber || selChat.id.split('@')[0];
            router.push(`/crm?search=${num.replace(/\D/g, '')}`);
          }}
          style={{
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 6,
            padding: '4px 8px',
            color: '#60a5fa',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontSize: '0.72rem',
            fontWeight: 600,
          }}
        >
          <Columns size={13} /> Kanban
        </button>
        <button
          type="button"
          title="Painel CRM & Detalhes"
          onClick={(e) => {
            e.stopPropagation();
            onToggleInfo();
          }}
          style={{
            background: showInfo
              ? 'rgba(59, 130, 246,0.15)'
              : 'rgba(255,255,255,0.05)',
            border: showInfo
              ? '1px solid rgba(59, 130, 246,0.3)'
              : '1px solid rgba(255,255,255,0.08)',
            borderRadius: 6,
            padding: '4px 8px',
            color: showInfo ? C.green : 'rgba(255,255,255,0.7)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontSize: '0.72rem',
            fontWeight: 600,
          }}
        >
          <Info size={13} /> CRM
        </button>
      </div>
    </div>
  );
}
