'use client';

import React from 'react';
import { FileText, Loader2, Paperclip, Send, X } from 'lucide-react';
import { CHAT_COLORS } from './chat-styles';

export function AttachmentPreviewModal({
  attachmentFile,
  attachmentPreview,
  attachmentCaption,
  uploadingAttachment,
  onCaptionChange,
  onClose,
  onSend,
}: {
  attachmentFile: File;
  attachmentPreview: string;
  attachmentCaption: string;
  uploadingAttachment: boolean;
  onCaptionChange: (value: string) => void;
  onClose: () => void;
  onSend: () => void;
}) {
  const C = CHAT_COLORS;
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9998,
        background: 'rgba(11,20,26,0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 460,
          background: '#1C1E21',
          borderRadius: 16,
          border: '1px solid rgba(255,255,255,0.08)',
          padding: '1.5rem',
          boxShadow: '0 24px 48px rgba(0,0,0,0.55)',
          color: 'white',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
          }}
        >
          <h4
            style={{
              margin: 0,
              fontSize: '1rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Paperclip size={16} color={C.green} /> Enviar Arquivo / Mídia
          </h4>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.5)',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.25)',
            borderRadius: 12,
            padding: '1rem',
            marginBottom: '1rem',
            minHeight: 150,
          }}
        >
          {attachmentPreview ? (
            attachmentFile.type.startsWith('video/') ? (
              <video
                src={attachmentPreview}
                controls
                style={{ maxHeight: 200, maxWidth: '100%', borderRadius: 8 }}
              />
            ) : (
              <img
                src={attachmentPreview}
                alt="Preview"
                style={{
                  maxHeight: 200,
                  maxWidth: '100%',
                  borderRadius: 8,
                  objectFit: 'contain',
                }}
              />
            )
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <FileText size={48} color={C.green} />
              <span
                style={{
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  maxWidth: 360,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {attachmentFile.name}
              </span>
              <span
                style={{
                  fontSize: '0.72rem',
                  color: 'rgba(255,255,255,0.45)',
                }}
              >
                {(attachmentFile.size / 1024).toFixed(1)} KB
              </span>
            </div>
          )}
        </div>

        <input
          type="text"
          placeholder="Adicionar legenda (opcional)..."
          value={attachmentCaption}
          onChange={(e) => onCaptionChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSend();
          }}
          style={{
            width: '100%',
            padding: '0.65rem 0.85rem',
            borderRadius: 8,
            background: '#26282D',
            border: '1px solid rgba(255,255,255,0.08)',
            color: 'white',
            fontSize: '0.85rem',
            outline: 'none',
            marginBottom: '1.25rem',
          }}
        />

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              flex: 1,
              padding: '0.6rem',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.06)',
              border: 'none',
              color: 'white',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={uploadingAttachment}
            onClick={onSend}
            style={{
              flex: 1,
              padding: '0.6rem',
              borderRadius: 8,
              background: C.green,
              border: 'none',
              color: '#101114',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            {uploadingAttachment ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Send size={15} />
            )}
            {uploadingAttachment ? 'Enviando...' : 'Enviar Agora'}
          </button>
        </div>
      </div>
    </div>
  );
}
