'use client';

import React from 'react';
import { AlertCircle, CircleDot, Loader2, Search, X } from 'lucide-react';
import { CHAT_COLORS } from './chat-styles';
import type { WhatsAppInstance } from './chat-types';

export type ChatFilter = 'all' | 'unread' | 'groups' | 'ai' | 'replied';

export function ChatSidebarHeader({
  instances,
  selInstance,
  onSelectInstance,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  unreadCount,
  repliedCount,
  filteredCount,
  loadingInstances,
  loadingChats,
  onOpenStatusModal,
}: {
  instances: WhatsAppInstance[];
  selInstance: string;
  onSelectInstance: (name: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  filter: ChatFilter;
  onFilterChange: (value: ChatFilter) => void;
  unreadCount: number;
  repliedCount: number;
  filteredCount: number;
  loadingInstances: boolean;
  loadingChats: boolean;
  onOpenStatusModal: () => void;
}) {
  const C = CHAT_COLORS;

  return (
    <>
      <div
        style={{
          padding: '0.75rem 1rem 0.5rem',
          borderBottom: '1px solid rgba(255,255,255,0.04)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.45rem',
          }}
        >
          <div
            style={{
              fontSize: '0.62rem',
              color: 'rgba(255,255,255,0.4)',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 1.2,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: C.green,
              }}
            />
            Central Multichip
          </div>
          <button
            type="button"
            onClick={onOpenStatusModal}
            title="Status / Stories"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'rgba(255,255,255,0.45)',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <CircleDot size={14} style={{ color: C.green }} />
            <span
              style={{ fontSize: '0.7rem', fontWeight: 700, color: C.green }}
            >
              Status
            </span>
          </button>
        </div>

        {loadingInstances ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              color: 'rgba(255,255,255,0.35)',
              fontSize: '0.78rem',
              padding: '0.3rem 0',
            }}
          >
            <Loader2 size={13} className="animate-spin" /> Carregando
            conexões...
          </div>
        ) : instances.length === 0 ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              color: '#ef4444',
              fontSize: '0.78rem',
              padding: '0.3rem 0',
            }}
          >
            <AlertCircle size={13} /> Nenhum chip conectado
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              gap: 6,
              overflowX: 'auto',
              scrollbarWidth: 'none',
              padding: '2px 0 6px',
            }}
          >
            {instances.length > 1 && (
              <button
                type="button"
                onClick={() => onSelectInstance('all')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 20,
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  background:
                    selInstance === 'all' ? C.green : 'rgba(255,255,255,0.06)',
                  color:
                    selInstance === 'all' ? '#101114' : 'rgba(255,255,255,0.7)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  transition: 'all 0.15s ease',
                }}
              >
                🌐 Todas ({instances.length})
              </button>
            )}
            {instances.map((i) => (
              <button
                key={i.id}
                type="button"
                onClick={() => onSelectInstance(i.name)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 20,
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  background:
                    selInstance === i.name ? C.green : 'rgba(255,255,255,0.06)',
                  color:
                    selInstance === i.name
                      ? '#101114'
                      : 'rgba(255,255,255,0.7)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  transition: 'all 0.15s ease',
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: selInstance === i.name ? '#101114' : '#22c55e',
                  }}
                />
                {i.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ padding: '0.5rem 0.85rem 0.35rem', flexShrink: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: C.input,
            padding: '0.42rem 0.75rem',
            borderRadius: 999,
            boxShadow:
              'inset 0 2px 6px rgba(0,0,0,0.55), inset 0 -1px 0 rgba(255,255,255,0.04)',
          }}
        >
          <Search size={14} color="rgba(255,255,255,0.35)" />
          <input
            type="text"
            placeholder="Pesquisar conversa ou número..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            style={{
              background: 'none',
              border: 'none',
              color: 'white',
              outline: 'none',
              fontSize: '0.8rem',
              width: '100%',
            }}
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'rgba(255,255,255,0.35)',
                padding: 0,
              }}
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          padding: '0.2rem 0.85rem 0.55rem',
          flexShrink: 0,
          borderBottom: '1px solid rgba(255,255,255,0.04)',
        }}
      >
        {(
          [
            { id: 'all', label: 'Todas' },
            { id: 'unread', label: 'Não lidas', count: unreadCount },
            { id: 'groups', label: 'Grupos' },
            { id: 'ai', label: 'IA Ativa' },
            { id: 'replied', label: 'Responderam', count: repliedCount },
          ] as Array<{ id: ChatFilter; label: string; count?: number }>
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`wa-filter-tab${active ? ' is-active' : ''}`}
              onClick={() => onFilterChange(tab.id)}
              style={{
                padding: '5px 11px',
                borderRadius: 999,
                fontSize: '0.72rem',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                background: active
                  ? 'linear-gradient(135deg, #3b82f6, #2563eb)'
                  : 'rgba(255,255,255,0.05)',
                color: active ? '#ffffff' : 'rgba(255,255,255,0.68)',
                border: active
                  ? '1px solid rgba(96, 165, 250, 0.5)'
                  : '1px solid rgba(255,255,255,0.07)',
                boxShadow: active
                  ? '0 2px 10px rgba(59, 130, 246, 0.35)'
                  : '2px 2px 4px rgba(0,0,0,0.35), -1px -1px 3px rgba(255,255,255,0.03)',
              }}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && tab.count > 0 && (
                <span
                  style={{
                    background: active
                      ? 'rgba(255,255,255,0.22)'
                      : 'rgba(59, 130, 246, 0.18)',
                    color: active ? '#ffffff' : '#60a5fa',
                    fontSize: '0.62rem',
                    fontWeight: 800,
                    padding: '1px 6px',
                    borderRadius: 999,
                    lineHeight: 1.2,
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div
        style={{
          padding: '0.35rem 1rem 0.25rem',
          flexShrink: 0,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.35)' }}>
          {filteredCount} conversa{filteredCount !== 1 ? 's' : ''}
          {selInstance === 'all' && ' (multichip)'}
        </span>
        {loadingChats && (
          <Loader2
            size={11}
            className="animate-spin"
            color="rgba(255,255,255,0.3)"
          />
        )}
      </div>
    </>
  );
}
