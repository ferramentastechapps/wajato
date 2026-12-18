'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bot,
  Building2,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Columns,
  FileText,
  Flame,
  Globe,
  LayoutDashboard,
  ListFilter,
  LogOut,
  MessageSquare,
  Send,
  Smartphone,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { logger } from '@/lib/logger';

interface SidebarProps {
  username?: string;
  isOpen?: boolean;
  onClose?: () => void;
}

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Conexões', href: '/connections', icon: Smartphone },
  { label: 'Proxies', href: '/settings/proxies', icon: Globe },
  { label: 'Conversas', href: '/chat', icon: MessageSquare },
  { label: 'Contatos', href: '/contacts', icon: Users },
  { label: 'Segmentações', href: '/contacts/segments', icon: ListFilter },
  { label: 'CRM Kanban', href: '/crm', icon: Columns },
  { label: 'Empresas & IA', href: '/companies', icon: Building2 },
  { label: 'Assinaturas', href: '/subscriptions', icon: CalendarClock },
  { label: 'Templates', href: '/templates', icon: FileText },
  { label: 'Campanhas', href: '/campaigns', icon: Send },
  { label: 'Auto-Responder', href: '/chatbot', icon: Bot },
  { label: 'Aquecimento', href: '/warmup', icon: Flame },
  { label: 'Métricas', href: '/metrics', icon: BarChart3 },
  { label: 'Análises', href: '/analytics', icon: TrendingUp },
];

function SidebarBrand({
  collapsed,
  onClose,
}: {
  collapsed: boolean;
  onClose?: () => void;
}) {
  return (
    <div
      className="sidebar-brand"
      style={{
        display: 'flex',
        justifyContent: collapsed ? 'center' : 'space-between',
        alignItems: 'center',
        width: '100%',
        overflow: 'hidden',
      }}
    >
      {collapsed ? (
        <MessageSquare size={24} style={{ fill: 'currentColor' }} />
      ) : (
        <div className="brand-logo">
          <MessageSquare size={24} style={{ fill: 'currentColor' }} />
          <span>WaJato</span>
        </div>
      )}
      {!collapsed && onClose && (
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.25rem',
          }}
          aria-label="Fechar menu"
        >
          <X size={20} />
        </button>
      )}
    </div>
  );
}

function SidebarFooter({
  collapsed,
  username,
  onLogout,
}: {
  collapsed: boolean;
  username: string;
  onLogout: () => void;
}) {
  return (
    <>
      <div
        className="sidebar-footer"
        style={{
          opacity: collapsed ? 0 : 1,
          pointerEvents: collapsed ? 'none' : 'auto',
          transition: 'opacity 0.2s ease',
        }}
      >
        {!collapsed && (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1rem',
                padding: '0.25rem',
              }}
            >
              <div className="user-profile">
                <div className="user-avatar">
                  {username[0]?.toUpperCase() || 'A'}
                </div>
                <div className="user-info">
                  <span className="user-name">{username}</span>
                  <span className="user-role">Administrador</span>
                </div>
              </div>
            </div>
            <button
              onClick={onLogout}
              className="btn btn-secondary"
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '0.5rem',
              }}
            >
              <LogOut size={16} />
              <span>Sair</span>
            </button>
          </>
        )}
      </div>

      {collapsed && (
        <div
          style={{
            position: 'absolute',
            bottom: '1rem',
            left: '50%',
            transform: 'translateX(-50%)',
          }}
        >
          <button
            onClick={onLogout}
            className="btn btn-secondary"
            style={{
              width: '40px',
              height: '40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.5rem',
              borderRadius: '50%',
            }}
            title="Sair"
          >
            <LogOut size={16} />
          </button>
        </div>
      )}
    </>
  );
}

export default function Sidebar({
  username = 'Admin',
  isOpen = false,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (response.ok) {
        router.push('/login');
        router.refresh();
      }
    } catch (err) {
      logger.error('Erro ao sair', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <aside
      className={`sidebar ${isOpen ? 'open' : ''}`}
      style={{
        width: collapsed ? '70px' : '260px',
        transition: 'width 0.3s ease',
      }}
    >
      <SidebarBrand collapsed={collapsed} onClose={onClose} />

      <button
        onClick={() => setCollapsed(!collapsed)}
        style={{
          position: 'absolute',
          right: '-16px',
          top: '50%',
          transform: 'translateY(-50%)',
          width: '32px',
          height: '32px',
          borderRadius: '50%',
          border: '2px solid var(--primary-color)',
          background: 'var(--sidebar-bg)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--primary-color)',
          zIndex: 10,
          transition: 'all 0.15s',
          boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
        }}
        title={collapsed ? 'Expandir menu' : 'Recolher menu'}
      >
        {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
      </button>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${isActive ? 'active' : ''}`}
              onClick={() => onClose && onClose()}
              style={{
                justifyContent: collapsed ? 'center' : 'flex-start',
                padding: collapsed ? '0.75rem' : undefined,
              }}
              title={collapsed ? item.label : undefined}
            >
              <Icon size={18} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <SidebarFooter
        collapsed={collapsed}
        username={username}
        onLogout={handleLogout}
      />
    </aside>
  );
}
