import React, { useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Info,
  Menu,
  Moon,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import PushToggle from '@/components/pwa/PushToggle';

interface Notification {
  id: string;
  title: string;
  description: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  createdAt: string;
}

interface HeaderProps {
  title: string;
  hideTitle?: boolean;
  hideStatusBadge?: boolean;
  waStatus?: 'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED';
  onMenuToggle?: () => void;
  theme?: 'dark' | 'light';
  onThemeToggle?: () => void;
  notifications?: Notification[];
  onClearNotifications?: () => void;
}

const STATUS_BADGE_MAP: Record<string, { cls: string; text: string }> = {
  CONNECTED: { cls: 'badge-success', text: 'WhatsApp Conectado' },
  INITIALIZING: { cls: 'badge-warning', text: 'Inicializando' },
  DISCONNECTED: { cls: 'badge-error', text: 'WhatsApp Desconectado' },
};

function NotificationTypeIcon({ type }: { type: string }) {
  if (type === 'SUCCESS') {
    return <CheckCircle2 size={14} style={{ color: 'var(--success)' }} />;
  }
  if (type === 'WARNING') {
    return <AlertCircle size={14} style={{ color: 'var(--warning)' }} />;
  }
  if (type === 'ERROR') {
    return <ShieldAlert size={14} style={{ color: 'var(--error)' }} />;
  }
  return <Info size={14} style={{ color: 'var(--info)' }} />;
}

function HeaderNotificationsBell({
  notifications,
  showDropdown,
  onToggle,
  onClear,
  onClose,
}: {
  notifications: Notification[];
  showDropdown: boolean;
  onToggle: () => void;
  onClear?: () => void;
  onClose: () => void;
}) {
  return (
    <div className="notifications-container">
      <button
        onClick={onToggle}
        className="notifications-bell"
        title="Notificações"
        aria-label="Visualizar notificações"
      >
        <Bell size={18} />
        {notifications.length > 0 && (
          <span className="notifications-badge">{notifications.length}</span>
        )}
      </button>

      {showDropdown && (
        <div className="notifications-dropdown">
          <div className="notifications-header">
            <span>Alertas do Sistema</span>
            {notifications.length > 0 && onClear && (
              <span
                className="notifications-clear"
                onClick={() => {
                  onClear();
                  onClose();
                }}
              >
                Limpar
              </span>
            )}
          </div>
          <div className="notifications-list">
            {notifications.length === 0 ? (
              <div className="notification-empty">Sem novas notificações.</div>
            ) : (
              notifications.map((item) => (
                <div key={item.id} className="notification-item">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    <NotificationTypeIcon type={item.type} />
                    <span className="notification-title">{item.title}</span>
                  </div>
                  <span className="notification-desc">{item.description}</span>
                  <span className="notification-time">
                    {new Date(item.createdAt).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Header({
  title,
  hideTitle,
  hideStatusBadge,
  waStatus = 'DISCONNECTED',
  onMenuToggle,
  theme = 'dark',
  onThemeToggle,
  notifications = [],
  onClearNotifications,
}: HeaderProps) {
  const [showDropdown, setShowDropdown] = useState(false);

  const badge = STATUS_BADGE_MAP[waStatus] ?? STATUS_BADGE_MAP.DISCONNECTED;

  const today = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <header className="header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        {onMenuToggle && (
          <button
            onClick={onMenuToggle}
            className="menu-toggle"
            aria-label="Abrir menu"
          >
            <Menu size={20} />
          </button>
        )}
        {!hideTitle && (
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>{title}</h1>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        {!hideStatusBadge && (
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span className={`badge ${badge.cls}`}>{badge.text}</span>
          </div>
        )}

        {onThemeToggle && (
          <button
            onClick={onThemeToggle}
            className="theme-toggle"
            title={theme === 'dark' ? 'Tema Claro' : 'Tema Escuro'}
            aria-label="Alternar tema"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        )}

        <PushToggle />

        <HeaderNotificationsBell
          notifications={notifications}
          showDropdown={showDropdown}
          onToggle={() => setShowDropdown(!showDropdown)}
          onClear={onClearNotifications}
          onClose={() => setShowDropdown(false)}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            color: '#9ca3af',
            fontSize: '0.875rem',
            borderLeft: '1px solid rgba(255,255,255,0.08)',
            paddingLeft: '1rem',
            height: '24px',
          }}
        >
          <Calendar size={16} />
          <span style={{ whiteSpace: 'nowrap' }}>{today}</span>
        </div>
      </div>
    </header>
  );
}
