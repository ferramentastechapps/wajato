'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Shuffle,
} from 'lucide-react';

export function TemplatePreviewHeader({
  bodyCount,
  previewBodyIdx,
  onPreviewBodyIdxChange,
  enableHook,
  hookCount,
  previewHookIdx,
  onPreviewHookIdxChange,
}: {
  bodyCount: number;
  previewBodyIdx: number;
  onPreviewBodyIdxChange: (idx: number) => void;
  enableHook: boolean;
  hookCount: number;
  previewHookIdx: number;
  onPreviewHookIdxChange: (idx: number) => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}
    >
      <h4
        style={{
          fontSize: '1rem',
          color: '#9ca3af',
          fontWeight: 500,
          margin: 0,
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
        }}
      >
        <MessageSquare size={15} />
        Visualização no WhatsApp
      </h4>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        {bodyCount > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.25rem',
              fontSize: '0.72rem',
              color: '#34d399',
            }}
          >
            <Shuffle size={11} />
            <span>
              Body {previewBodyIdx + 1}/{bodyCount}
            </span>
            <button
              type="button"
              onClick={() =>
                onPreviewBodyIdxChange(
                  previewBodyIdx > 0 ? previewBodyIdx - 1 : bodyCount - 1
                )
              }
              style={{
                background: 'rgba(52,211,153,0.08)',
                border: '1px solid rgba(52,211,153,0.2)',
                color: '#34d399',
                borderRadius: '4px',
                padding: '1px 4px',
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={11} />
            </button>
            <button
              type="button"
              onClick={() =>
                onPreviewBodyIdxChange((previewBodyIdx + 1) % bodyCount)
              }
              style={{
                background: 'rgba(52,211,153,0.08)',
                border: '1px solid rgba(52,211,153,0.2)',
                color: '#34d399',
                borderRadius: '4px',
                padding: '1px 4px',
                cursor: 'pointer',
              }}
            >
              <ChevronRight size={11} />
            </button>
          </div>
        )}

        {enableHook && hookCount > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.75rem',
              color: '#9ca3af',
            }}
          >
            <span>
              Saudação {previewHookIdx + 1}/{hookCount}
            </span>
            <button
              type="button"
              onClick={() =>
                onPreviewHookIdxChange(
                  previewHookIdx > 0 ? previewHookIdx - 1 : hookCount - 1
                )
              }
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                color: '#e5e7eb',
                borderRadius: '4px',
                padding: '2px 4px',
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={13} />
            </button>
            <button
              type="button"
              onClick={() =>
                onPreviewHookIdxChange((previewHookIdx + 1) % hookCount)
              }
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                color: '#e5e7eb',
                borderRadius: '4px',
                padding: '2px 4px',
                cursor: 'pointer',
              }}
            >
              <ChevronRight size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
