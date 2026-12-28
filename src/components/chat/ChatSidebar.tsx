'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, MessageSquare } from 'lucide-react';
import { CHAT_LIST_PAGE_SIZE, paginateChats } from './chat-pagination';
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

  const [visibleCount, setVisibleCount] = useState(CHAT_LIST_PAGE_SIZE);
  useEffect(() => {
    setVisibleCount(CHAT_LIST_PAGE_SIZE);
  }, [filter, search, selInstance]);
  const page = paginateChats(filtered, visibleCount);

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
          <>
            {page.visible.map((chat) => {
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
            })}
            {page.hasMore && (
              <div style={{ padding: '0.9rem 1rem 1.4rem' }}>
                <button
                  type="button"
                  onClick={() => setVisibleCount(page.nextCount)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    padding: '0.8rem 1rem',
                    borderRadius: '999px',
                    border: '1px solid rgba(255,255,255,0.14)',
                    background: 'rgba(255,255,255,0.06)',
                    color: '#fff',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Mostrar mais
                  <ChevronDown size={18} />
                </button>
                <div
                  style={{
                    textAlign: 'center',
                    marginTop: '0.55rem',
                    color: 'rgba(255,255,255,0.45)',
                    fontSize: '0.75rem',
                  }}
                >
                  Mostrando {page.visible.length} de {filtered.length} ·{' '}
                  {page.remaining} restantes
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
