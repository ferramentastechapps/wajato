'use client';

import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { PROTECTION_GUIDE } from './connections-types';

export function ProtectionGuidePanel() {
  const [showGuide, setShowGuide] = useState(false);

  return (
    <div
      className="card-glass"
      style={{
        marginBottom: '1.25rem',
        border: '1px solid rgba(59,130,246,0.1)',
        overflow: 'hidden',
      }}
    >
      <button
        type="button"
        onClick={() => setShowGuide(!showGuide)}
        style={{
          width: '100%',
          background: 'none',
          border: 'none',
          color: 'white',
          padding: '0.85rem 1.25rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BookOpen size={16} color="#3b82f6" />
          <span
            style={{ fontSize: '0.85rem', fontWeight: 700, color: '#3b82f6' }}
          >
            📖 Como Proteger Seus Números — Guia Anti-Ban
          </span>
        </div>
        {showGuide ? (
          <ChevronUp size={16} color="rgba(255,255,255,0.4)" />
        ) : (
          <ChevronDown size={16} color="rgba(255,255,255,0.4)" />
        )}
      </button>
      {showGuide && (
        <div
          style={{
            padding: '0 1.25rem 1.25rem',
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fill, minmax(min(300px, 100%), 1fr))',
            gap: '0.75rem',
          }}
        >
          {PROTECTION_GUIDE.map((item, i) => (
            <div
              key={i}
              style={{
                padding: '0.85rem 1rem',
                background: 'rgba(255,255,255,0.03)',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.05)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginBottom: '0.4rem',
                }}
              >
                <span style={{ fontSize: '1.1rem' }}>{item.icon}</span>
                <span
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: 'white',
                  }}
                >
                  {i + 1}. {item.title}
                </span>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.72rem',
                  color: 'rgba(255,255,255,0.45)',
                  lineHeight: 1.45,
                }}
              >
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
