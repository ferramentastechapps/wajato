'use client';

import React from 'react';
import { Download, ExternalLink, X } from 'lucide-react';
import type { LightboxMedia } from './chat-types';

export function LightboxModal({
  media,
  onClose,
}: {
  media: LightboxMedia;
  onClose: () => void;
}) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'rgba(0,0,0,0.92)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
      }}
      onClick={onClose}
    >
      <div
        style={{
          position: 'absolute',
          top: 20,
          right: 24,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          zIndex: 10001,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <a
          href={media.url}
          download
          target="_blank"
          rel="noopener noreferrer"
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.15)',
            color: 'white',
            borderRadius: 8,
            padding: '6px 14px',
            fontSize: '0.78rem',
            fontWeight: 600,
            textDecoration: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            backdropFilter: 'blur(6px)',
          }}
        >
          <Download size={14} /> Baixar
        </a>
        <a
          href={media.url}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.15)',
            color: 'white',
            borderRadius: 8,
            padding: '6px 14px',
            fontSize: '0.78rem',
            fontWeight: 600,
            textDecoration: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            backdropFilter: 'blur(6px)',
          }}
        >
          <ExternalLink size={14} /> Abrir original
        </a>
        <button
          type="button"
          onClick={onClose}
          style={{
            background: 'rgba(255,255,255,0.15)',
            border: 'none',
            color: 'white',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={18} />
        </button>
      </div>

      <div
        style={{
          maxWidth: '90vw',
          maxHeight: '82vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {media.type === 'video' ? (
          <video
            src={media.url}
            controls
            autoPlay
            style={{
              maxWidth: '90vw',
              maxHeight: '75vh',
              borderRadius: 12,
              boxShadow: '0 20px 50px rgba(0,0,0,0.8)',
            }}
          />
        ) : (
          <img
            src={media.url}
            alt="Lightbox"
            style={{
              maxWidth: '90vw',
              maxHeight: '75vh',
              objectFit: 'contain',
              borderRadius: 12,
              boxShadow: '0 20px 50px rgba(0,0,0,0.8)',
            }}
          />
        )}
        {media.caption && (
          <div
            style={{
              marginTop: 14,
              color: 'white',
              fontSize: '0.92rem',
              background: 'rgba(0,0,0,0.65)',
              padding: '8px 18px',
              borderRadius: 10,
              backdropFilter: 'blur(8px)',
              textAlign: 'center',
              maxWidth: '80vw',
            }}
          >
            {media.caption}
          </div>
        )}
      </div>
    </div>
  );
}
