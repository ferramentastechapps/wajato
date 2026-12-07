'use client';

import React from 'react';
import { CHAT_COLORS } from './chat-styles';

export function StatusMediaUploadField({
  postType,
  selectedStatusFile,
  uploadedMediaPreview,
  postMediaUrl,
  onFileChange,
  onMediaUrlChange,
}: {
  postType: 'image' | 'video';
  selectedStatusFile: File | null;
  uploadedMediaPreview: string;
  postMediaUrl: string;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onMediaUrlChange: (url: string) => void;
}) {
  const C = CHAT_COLORS;
  const label = postType === 'image' ? 'Imagem' : 'Vídeo';

  return (
    <div>
      <label
        style={{
          fontSize: '0.68rem',
          color: C.green,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: 0.5,
          display: 'block',
          marginBottom: 6,
        }}
      >
        Arquivo de {label}
      </label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <input
          type="file"
          accept={postType === 'image' ? 'image/*' : 'video/*'}
          onChange={onFileChange}
          style={{ display: 'none' }}
          id="status-file-upload"
        />
        <label
          htmlFor="status-file-upload"
          style={{
            width: '100%',
            padding: '0.65rem 0.8rem',
            background: '#1C1E21',
            border: '1px solid rgba(255,255,255,0.06)',
            borderRadius: 8,
            color: 'white',
            fontSize: '0.82rem',
            outline: 'none',
            cursor: 'pointer',
            textAlign: 'center',
            display: 'block',
            fontWeight: 600,
          }}
        >
          📁{' '}
          {selectedStatusFile
            ? `Selecionado: ${selectedStatusFile.name}`
            : `Selecionar arquivo de ${label.toLowerCase()}`}
        </label>

        {uploadedMediaPreview && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              margin: '10px 0',
              border: '1px dashed rgba(255,255,255,0.1)',
              borderRadius: 8,
              padding: 8,
            }}
          >
            {postType === 'image' ? (
              <img
                src={uploadedMediaPreview}
                alt="Preview"
                style={{
                  maxWidth: '100%',
                  maxHeight: 120,
                  borderRadius: 6,
                  objectFit: 'contain',
                }}
              />
            ) : (
              <video
                src={uploadedMediaPreview}
                controls
                style={{ maxWidth: '100%', maxHeight: 120, borderRadius: 6 }}
              />
            )}
          </div>
        )}

        <input
          type="text"
          value={postMediaUrl}
          onChange={(e) => onMediaUrlChange(e.target.value)}
          placeholder={
            postType === 'image'
              ? 'https://exemplo.com/foto.jpg'
              : 'https://exemplo.com/video.mp4'
          }
          style={{
            width: '100%',
            padding: '0.55rem 0.8rem',
            background: '#1C1E21',
            border: '1px solid rgba(255,255,255,0.06)',
            borderRadius: 8,
            color: 'white',
            fontSize: '0.82rem',
            outline: 'none',
          }}
        />
      </div>
    </div>
  );
}
