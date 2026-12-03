'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  FileText,
  Send,
  BarChart3,
  LogOut,
  MessageSquare,
  Flame,
  Smartphone,
  Bot,
  ListFilter,
  Columns,
  Building2,
  CalendarClock,
  Globe,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface SidebarProps {
  username?: string;
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ username = 'Admin', isOpen = false, onClose }: SidebarProps) {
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
      console.error('Erro ao sair:', err);
    }
  };

  const navItems = [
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
  ];

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`} style={{ width: collapsed ? '70px' : '260px', transition: 'width 0.3s ease' }}>
      <div className="sidebar-brand" style={{ display: 'flex', justifyContent: collapsed ? 'center' : 'space-between', alignItems: 'center', width: '100%', overflow: 'hidden' }}>
        {!collapsed && (
          <div className="brand-logo">
            <MessageSquare size={24} style={{ fill: 'currentColor' }} />
            <span>WaJato</span>
          </div>
        )}
        {collapsed && (
          <MessageSquare size={24} style={{ fill: 'currentColor' }} />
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
              padding: '0.25rem'
            }}
            aria-label="Fechar menu"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Toggle collapse button */}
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
          boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--primary-color)';
          e.currentTarget.style.color = 'white';
          e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'var(--sidebar-bg)';
          e.currentTarget.style.color = 'var(--primary-color)';
          e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
        }}
        title={collapsed ? 'Expandir menu' : 'Recolher menu'}
      >
        {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
      </button>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${isActive ? 'active' : ''}`}
              onClick={() => onClose && onClose()}
              style={{ justifyContent: collapsed ? 'center' : 'flex-start', padding: collapsed ? '0.75rem' : undefined }}
              title={collapsed ? item.label : undefined}
            >
              <Icon size={18} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-footer" style={{ opacity: collapsed ? 0 : 1, pointerEvents: collapsed ? 'none' : 'auto', transition: 'opacity 0.2s ease' }}>
        {!collapsed && (
          <>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1rem',
              padding: '0.25rem'
            }}>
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
              onClick={handleLogout}
              className="btn btn-secondary"
              style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '0.5rem', padding: '0.5rem' }}
            >
              <LogOut size={16} />
              <span>Sair</span>
            </button>
          </>
        )}
      </div>

      {collapsed && (
        <div style={{ position: 'absolute', bottom: '1rem', left: '50%', transform: 'translateX(-50%)' }}>
          <button
            onClick={handleLogout}
            className="btn btn-secondary"
            style={{ width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0.5rem', borderRadius: '50%' }}
            title="Sair"
          >
            <LogOut size={16} />
          </button>
        </div>
      )}
    </aside>
  );
}
