'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import GlobalSearch from './GlobalSearch';
import Header from './Header';
import MobileBottomNav from './MobileBottomNav';
import Sidebar from './Sidebar';
import { logger } from '@/lib/logger';

interface Notification {
  id: string;
  title: string;
  description: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  createdAt: string;
}

interface Toast {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
}

interface AppLayoutProps {
  children: React.ReactNode;
  title: string;
  /** Esconde o título da página no cabeçalho (ex.: chat, que já tem topo próprio). */
  hideTitle?: boolean;
  /** Esconde o selo de status do WhatsApp no cabeçalho (o status segue em Conexões). */
  hideStatusBadge?: boolean;
}

function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div className="toast-container">
      {toasts.map((t) => (
        <div key={t.id} className={`toast-item toast-${t.type.toLowerCase()}`}>
          <div className="toast-body">
            <div className="toast-title">{t.title}</div>
            <div className="toast-message">{t.message}</div>
          </div>
          <button
            onClick={() => onDismiss(t.id)}
            className="toast-close"
            aria-label="Fechar alerta"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function AppLayout({
  children,
  title,
  hideTitle,
  hideStatusBadge,
}: AppLayoutProps) {
  const [waStatus, setWaStatus] = useState<
    'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED'
  >('DISCONNECTED');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const knownNotificationIds = useRef<Set<string>>(new Set());
  const isFirstLoad = useRef(true);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const addToast = (
    toastTitle: string,
    message: string,
    type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' = 'INFO'
  ) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, title: toastTitle, message, type }]);
    setTimeout(() => removeToast(id), 4000);
  };

  const checkStatus = async () => {
    try {
      const response = await fetch('/api/whatsapp/status');
      if (response.ok) {
        const data = await response.json();
        setWaStatus(data.status);
      }
    } catch (err) {
      logger.error('Erro ao buscar status do WhatsApp', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const fetchNotifications = async () => {
    try {
      const response = await fetch('/api/notifications');
      if (!response.ok) return;
      const data = await response.json();
      const newNotifications: Notification[] = data.notifications || [];
      setNotifications(newNotifications);

      if (isFirstLoad.current) {
        newNotifications.forEach((n) => knownNotificationIds.current.add(n.id));
        isFirstLoad.current = false;
        return;
      }
      newNotifications.forEach((n) => {
        if (!knownNotificationIds.current.has(n.id)) {
          addToast(n.title, n.description, n.type);
          knownNotificationIds.current.add(n.id);
        }
      });
    } catch (err) {
      logger.error('Erro ao buscar notificações', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleClearNotifications = async () => {
    try {
      const response = await fetch('/api/notifications', { method: 'DELETE' });
      if (response.ok) {
        setNotifications([]);
        notifications.forEach((n) => knownNotificationIds.current.add(n.id));
      }
    } catch (err) {
      logger.error('Erro ao limpar notificações', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('theme', nextTheme);
  };

  useEffect(() => {
    const validateSession = async () => {
      try {
        const response = await fetch('/api/contacts');
        if (response.status === 401) window.location.href = '/login';
      } catch (err) {
        logger.error('Erro ao validar sessão', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };

    const savedTheme = localStorage.getItem('theme') as 'dark' | 'light';
    const initialTheme = savedTheme || 'dark';
    if (savedTheme) setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', initialTheme);

    validateSession();
    checkStatus();
    fetchNotifications();

    const intervalStatus = setInterval(checkStatus, 20000);
    const intervalNotifications = setInterval(fetchNotifications, 10000);
    return () => {
      clearInterval(intervalStatus);
      clearInterval(intervalNotifications);
    };
  }, []);

  return (
    <div className="app-container">
      <Sidebar
        username="Admin"
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div
        className={`sidebar-overlay ${isSidebarOpen ? 'open' : ''}`}
        onClick={() => setIsSidebarOpen(false)}
      />

      <div className="main-content">
        <Header
          title={title}
          hideTitle={hideTitle}
          hideStatusBadge={hideStatusBadge}
          waStatus={waStatus}
          onMenuToggle={() => setIsSidebarOpen(true)}
          theme={theme}
          onThemeToggle={toggleTheme}
          notifications={notifications}
          onClearNotifications={handleClearNotifications}
        />
        <main className="page-container">{children}</main>
      </div>

      <MobileBottomNav />
      <GlobalSearch />
      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </div>
  );
}
