'use client';

import React from 'react';
import { Bell, BellOff, FolderOpen, Users } from 'lucide-react';
import type { ContactStats } from './contacts-types';

export function ContactsStatsBar({
  stats,
  groupsCount,
}: {
  stats: ContactStats;
  groupsCount: number;
}) {
  const cards = [
    {
      label: 'Total',
      value: stats.total,
      color: '#6366f1',
      icon: <Users size={18} />,
    },
    {
      label: 'Ativos',
      value: stats.active,
      color: '#22c55e',
      icon: <Bell size={18} />,
    },
    {
      label: 'Opt-Out',
      value: stats.optOut,
      color: '#ef4444',
      icon: <BellOff size={18} />,
    },
    {
      label: 'Grupos',
      value: groupsCount,
      color: '#f59e0b',
      icon: <FolderOpen size={18} />,
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
        gap: '1rem',
        marginBottom: '1.25rem',
      }}
    >
      {cards.map((s) => (
        <div
          key={s.label}
          className="card-glass"
          style={{
            padding: '1rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            borderLeft: `3px solid ${s.color}`,
            transition: 'transform 0.2s',
          }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.transform = 'translateY(-2px)')
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.transform = 'translateY(0)')
          }
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: `${s.color}15`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: s.color,
              flexShrink: 0,
            }}
          >
            {s.icon}
          </div>
          <div>
            <p
              style={{
                fontSize: '1.5rem',
                fontWeight: 700,
                color: s.color,
                lineHeight: 1,
              }}
            >
              {s.value.toLocaleString('pt-BR')}
            </p>
            <p
              style={{
                fontSize: '0.75rem',
                color: '#6b7280',
                marginTop: '0.2rem',
              }}
            >
              {s.label}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
