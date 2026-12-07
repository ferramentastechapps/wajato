'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  Smartphone,
  Bot,
} from 'lucide-react';

/**
 * Barra de navegação inferior (só aparece no mobile, via CSS em globals.css).
 * Traz as telas mais usadas pra perto do polegar, sem precisar abrir o menu
 * lateral. As demais telas continuam no menu (hambúrguer/sidebar).
 */
const items = [
  { label: 'Início', href: '/', icon: LayoutDashboard },
  { label: 'Conversas', href: '/chat', icon: MessageSquare },
  { label: 'Contatos', href: '/contacts', icon: Users },
  { label: 'Conexões', href: '/connections', icon: Smartphone },
  { label: 'Chatbot', href: '/chatbot', icon: Bot },
];

export default function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="mobile-bottom-nav" aria-label="Navegação principal">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={isActive ? 'active' : ''}
          >
            <Icon size={22} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
