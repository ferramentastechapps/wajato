'use client';

import React, { useMemo } from 'react';
import { Shield, Shuffle } from 'lucide-react';
import { parseSpintax } from '@/lib/spintax';
import { TemplatePreviewHeader } from './TemplatePreviewHeader';

const PREVIEW_NAME = 'João Silva';
const PREVIEW_GROUP_LINK = 'https://chat.whatsapp.com/L1nKDePrOmOcOeS';

function formatBodyPreview(text: string) {
  if (!text) return '';
  const formatted = parseSpintax(
    text
      .replace(/{{nome}}/g, PREVIEW_NAME)
      .replace(/{{link}}/g, PREVIEW_GROUP_LINK)
  );
  return formatted.split('\n').map((line, i) => (
    <React.Fragment key={i}>
      {line}
      <br />
    </React.Fragment>
  ));
}

function getFormattedTime(offsetSeconds = 0) {
  const now = new Date(Date.now() + offsetSeconds * 1000);
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function TemplateWhatsAppPreview({
  body,
  bodyVariants,
  imageUrl,
  enableHook,
  hookMessage,
  hookVariants,
  hookMode,
  hookDelay,
  previewHookIdx,
  onPreviewHookIdxChange,
  previewBodyIdx,
  onPreviewBodyIdxChange,
}: {
  body: string;
  bodyVariants: string[];
  imageUrl: string;
  enableHook: boolean;
  hookMessage: string;
  hookVariants: string[];
  hookMode: 'ON_REPLY' | 'DELAY';
  hookDelay: number;
  previewHookIdx: number;
  onPreviewHookIdxChange: (idx: number) => void;
  previewBodyIdx: number;
  onPreviewBodyIdxChange: (idx: number) => void;
}) {
  const allHookOptions = useMemo(() => {
    const list = [hookMessage, ...hookVariants].filter((h) =>
      Boolean(h && h.trim().length > 0)
    );
    return list.length > 0 ? list : ['Olá {{nome}}, tudo bem?'];
  }, [hookMessage, hookVariants]);

  const allBodyOptions = useMemo(() => {
    const list = [body, ...bodyVariants].filter((b) =>
      Boolean(b && b.trim().length > 0)
    );
    return list.length > 0 ? list : [body || ''];
  }, [body, bodyVariants]);

  const currentHookPreview =
    allHookOptions[previewHookIdx % allHookOptions.length] || '';
  const currentBodyPreview =
    allBodyOptions[previewBodyIdx % Math.max(1, allBodyOptions.length)] || '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <TemplatePreviewHeader
        bodyCount={allBodyOptions.length}
        previewBodyIdx={previewBodyIdx}
        onPreviewBodyIdxChange={onPreviewBodyIdxChange}
        enableHook={enableHook}
        hookCount={allHookOptions.length}
        previewHookIdx={previewHookIdx}
        onPreviewHookIdxChange={onPreviewHookIdxChange}
      />

      <div
        className="wa-preview"
        style={{
          flex: 1,
          minHeight: '480px',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          padding: '1.25rem',
        }}
      >
        {enableHook && (
          <>
            <div
              style={{ alignSelf: 'flex-end', width: '90%', maxWidth: '280px' }}
            >
              <div
                style={{
                  fontSize: '0.675rem',
                  color: '#3b82f6',
                  fontWeight: 600,
                  marginBottom: '0.2rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                }}
              >
                <Shield size={10} /> 1ª Mensagem (Saudação Curta Anti-Ban)
              </div>
              <div
                className="wa-message"
                style={{ width: '100%', borderColor: 'rgba(59, 130, 246,0.3)' }}
              >
                <div style={{ wordBreak: 'break-word' }}>
                  {formatBodyPreview(currentHookPreview)}
                </div>
                <div className="wa-message-time">{getFormattedTime(0)}</div>
              </div>
            </div>

            {hookMode === 'ON_REPLY' && (
              <div
                style={{
                  alignSelf: 'flex-start',
                  width: '80%',
                  maxWidth: '240px',
                }}
              >
                <div
                  style={{
                    fontSize: '0.675rem',
                    color: '#9ca3af',
                    marginBottom: '0.2rem',
                  }}
                >
                  Resposta do Cliente ({PREVIEW_NAME}):
                </div>
                <div
                  style={{
                    background: '#202c33',
                    color: '#e9edef',
                    borderRadius: '8px 8px 8px 0',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.85rem',
                    position: 'relative',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
                  }}
                >
                  <div>Oi, pode sim! Tudo bem por aqui 👍</div>
                  <div
                    style={{
                      fontSize: '0.65rem',
                      color: '#8696a0',
                      textAlign: 'right',
                      marginTop: '0.2rem',
                    }}
                  >
                    {getFormattedTime(45)}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        <div style={{ alignSelf: 'flex-end', width: '90%', maxWidth: '280px' }}>
          {enableHook && (
            <div
              style={{
                fontSize: '0.675rem',
                color: '#38bdf8',
                fontWeight: 600,
                marginBottom: '0.2rem',
              }}
            >
              {hookMode === 'ON_REPLY'
                ? '2ª Mensagem (Enviada após o cliente responder)'
                : `2ª Mensagem (Enviada após ${hookDelay}s)`}
            </div>
          )}
          {allBodyOptions.length > 1 && (
            <div
              style={{
                fontSize: '0.65rem',
                color: '#34d399',
                marginBottom: '0.2rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              <Shuffle size={10} /> Versão {previewBodyIdx + 1} de{' '}
              {allBodyOptions.length}
            </div>
          )}

          <div className="wa-message" style={{ width: '100%' }}>
            {imageUrl && (
              <div className="wa-message-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Preview Media"
                  className="wa-message-image"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
            )}

            <div style={{ wordBreak: 'break-word' }}>
              {formatBodyPreview(currentBodyPreview) || (
                <span style={{ color: '#8696a0', fontStyle: 'italic' }}>
                  Mensagem vazia...
                </span>
              )}
            </div>

            <div className="wa-message-time">
              {getFormattedTime(
                enableHook ? (hookMode === 'ON_REPLY' ? 50 : hookDelay) : 0
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
