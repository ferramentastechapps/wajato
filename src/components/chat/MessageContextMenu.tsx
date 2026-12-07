'use client';

import React from 'react';
import { Copy, Forward, Reply, Star } from 'lucide-react';
import { getMsgText, type Message } from './chat-types';

export function MessageContextMenu({
  ctxMenu,
  onReply,
  onCopy,
  onClose,
}: {
  ctxMenu: { x: number; y: number; msg: Message };
  onReply: (msg: Message) => void;
  onCopy: (text: string) => void;
  onClose: () => void;
}) {
  const txt = getMsgText(ctxMenu.msg);
  return (
    <div
      style={{
        position: 'fixed',
        top: Math.min(ctxMenu.y, window.innerHeight - 200),
        left: Math.min(ctxMenu.x, window.innerWidth - 180),
        background: '#26282D',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 11,
        padding: '0.3rem',
        boxShadow: '0 10px 28px rgba(0,0,0,0.55)',
        zIndex: 1000,
        minWidth: 170,
        animation: 'wa-fadeUp 0.12s ease',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {[
        {
          icon: <Reply size={14} />,
          label: 'Responder',
          action: () => {
            onReply(ctxMenu.msg);
            onClose();
          },
        },
        {
          icon: <Copy size={14} />,
          label: 'Copiar texto',
          action: () => {
            onCopy(txt);
            onClose();
          },
          disabled: !txt,
        },
        { icon: <Star size={14} />, label: 'Destacar', action: onClose },
        { icon: <Forward size={14} />, label: 'Encaminhar', action: onClose },
      ]
        .filter((item) => !item.disabled)
        .map((item, i) => (
          <div
            key={i}
            className="wa-ctx-item"
            onClick={item.action}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '0.48rem 0.75rem',
              borderRadius: 7,
              cursor: 'pointer',
              color: 'rgba(255,255,255,0.78)',
              fontSize: '0.81rem',
              transition: 'background 0.1s',
            }}
          >
            {item.icon}
            {item.label}
          </div>
        ))}
    </div>
  );
}
