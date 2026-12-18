'use client';

import React, { useMemo } from 'react';
import { MessageSquare } from 'lucide-react';
import { ChatListSkeleton } from './ChatPrimitives';
import { ChatSidebarHeader, type ChatFilter } from './ChatSidebarHeader';
import { ChatSidebarItem } from './ChatSidebarItem';
import { CHAT_COLORS } from './chat-styles';
import type { Chat, WhatsAppInstance } from './chat-types';

interface ChatSidebarProps {
  instances: WhatsAppInstance[];
  selInstance: string;
  onSelectInstance: (name: string) => void;
  chats: Chat[];
  selChat: Chat | null;
  onOpenChat: (chat: Chat) => void;
  search: string;
  onSearchChange: (value: string) => void;
  filter: ChatFilter;
  onFilterChange: (value: ChatFilter) => void;
  loadingInstances: boolean;
  loadingChats: boolean;
  sidebarCollapsed: boolean;
  onOpenStatusModal: () => void;
}

export function ChatSidebar({
  instances,
  selInstance,
  onSelectInstance,
  chats,
  selChat,
  onOpenChat,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  loadingInstances,
  loadingChats,
  sidebarCollapsed,
  onOpenStatusModal,
}: ChatSidebarProps) {
  const C = CHAT_COLORS;

  const filtered = useMemo(() => {
    let list = chats;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.name?.toLowerCase().includes(q) ||
          c.id.includes(q) ||
          (c.phoneNumber && c.phoneNumber.includes(q))
      );
    }
    if (filter === 'unread')
      list = list.filter((c) => (c.unreadCount || 0) > 0);
    if (filter === 'groups') list = list.filter((c) => c.id.endsWith('@g.us'));
    if (filter === 'ai') {
      const now = new Date();
      list = list.filter(
        (c) =>
          !c.id.endsWith('@g.us') &&
          (!c.chatbotPausedUntil || new Date(c.chatbotPausedUntil) < now)
      );
    }
    if (filter === 'replied') list = list.filter((c) => c.hasReplied);
    return list;
  }, [chats, search, filter]);

  const unreadCount = chats.filter((c) => (c.unreadCount || 0) > 0).length;
  const repliedCount = chats.filter((c) => c.hasReplied).length;

  return (
    <div
      className="chat-list-pane"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: C.sidebar,
        borderRight: '1px solid rgba(255,255,255,0.06)',
        overflow: 'hidden',
        opacity: sidebarCollapsed ? 0 : 1,
        transition: 'opacity 0.2s ease',
        pointerEvents: sidebarCollapsed ? 'none' : 'auto',
      }}
    >
      <ChatSidebarHeader
        instances={instances}
        selInstance={selInstance}
        onSelectInstance={onSelectInstance}
        search={search}
        onSearchChange={onSearchChange}
        filter={filter}
        onFilterChange={onFilterChange}
        unreadCount={unreadCount}
        repliedCount={repliedCount}
        filteredCount={filtered.length}
        loadingInstances={loadingInstances}
        loadingChats={loadingChats}
        onOpenStatusModal={onOpenStatusModal}
      />

      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        {loadingChats && chats.length === 0 ? (
          <ChatListSkeleton />
        ) : filtered.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '4rem 1.5rem',
              color: 'rgba(255,255,255,0.25)',
              fontSize: '0.8rem',
              lineHeight: 1.5,
            }}
          >
            <MessageSquare
              size={32}
              style={{ margin: '0 auto 0.75rem', opacity: 0.3 }}
            />
            Nenhuma conversa encontrada neste filtro.
          </div>
        ) : (
          filtered.map((chat) => {
            const sel =
              selChat?.id === chat.id &&
              (selInstance !== 'all' ||
                selChat?.instanceName === chat.instanceName);
            return (
              <ChatSidebarItem
                key={`${chat.instanceName || selInstance}:${chat.id}`}
                chat={chat}
                selected={sel}
                selInstance={selInstance}
                onSelect={onOpenChat}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
