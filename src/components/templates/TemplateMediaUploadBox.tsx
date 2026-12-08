'use client';

import React from 'react';
import { Trash2, Upload } from 'lucide-react';
import { formatBytes, type CompressionResult } from '@/lib/image-compressor';

function UploadedMediaPreview({
  imageUrl,
  compressionInfo,
  uploadingImage,
  fileInputRef,
  onRemoveImage,
}: {
  imageUrl: string;
  compressionInfo: CompressionResult | null;
  uploadingImage: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onRemoveImage: () => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '1rem',
        padding: '0.75rem',
        background: 'rgba(0,0,0,0.25)',
        border: '1px solid rgba(56,189,248,0.2)',
        borderRadius: '10px',
      }}
    >
      <div
        style={{
          width: '70px',
          height: '70px',
          borderRadius: '8px',
          overflow: 'hidden',
          flexShrink: 0,
          background: 'rgba(0,0,0,0.4)',
          border: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          src={imageUrl}
          alt="Mídia"
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: '#38bdf8',
            }}
          >
            ⚡ Imagem Otimizada (WebP)
          </span>
          {compressionInfo && (
            <span
              style={{
                background: 'rgba(34,197,94,0.15)',
                color: '#22c55e',
                fontSize: '0.65rem',
                padding: '0.1rem 0.4rem',
                borderRadius: '999px',
                fontWeight: 700,
              }}
            >
              -{compressionInfo.savingsPercent}% mais leve
            </span>
          )}
        </div>

        {compressionInfo ? (
          <p
            style={{
              fontSize: '0.72rem',
              color: '#9ca3af',
              margin: '0.25rem 0 0 0',
            }}
          >
            Original:{' '}
            <span style={{ textDecoration: 'line-through' }}>
              {formatBytes(compressionInfo.originalSize)}
            </span>{' '}
            ➔ <strong>{formatBytes(compressionInfo.compressedSize)}</strong> (
            {compressionInfo.width}x{compressionInfo.height}px)
          </p>
        ) : (
          <p
            style={{
              fontSize: '0.72rem',
              color: '#9ca3af',
              margin: '0.25rem 0 0 0',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {imageUrl}
          </p>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.4rem' }}>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="btn btn-secondary"
          style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
          disabled={uploadingImage}
        >
          Trocar
        </button>
        <button
          type="button"
          onClick={onRemoveImage}
          className="btn btn-danger"
          style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
          disabled={uploadingImage}
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

function MediaUploadDropzone({
  uploadingImage,
  uploadProgress,
  fileInputRef,
  onDrop,
}: {
  uploadingImage: boolean;
  uploadProgress: string;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onDrop: (e: React.DragEvent) => void;
}) {
  return (
    <div
      onClick={() => fileInputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDrop={onDrop}
      style={{
        border: '2px dashed rgba(56,189,248,0.3)',
        borderRadius: '10px',
        padding: '1.5rem',
        textAlign: 'center',
        cursor: 'pointer',
        background: 'rgba(56,189,248,0.03)',
        transition: 'all 0.2s',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#38bdf8')}
      onMouseLeave={(e) =>
        (e.currentTarget.style.borderColor = 'rgba(56,189,248,0.3)')
      }
    >
      {uploadingImage ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <div
            style={{
              width: '28px',
              height: '28px',
              border: '3px solid rgba(56,189,248,0.2)',
              borderTopColor: '#38bdf8',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
            }}
          />
          <span
            style={{
              fontSize: '0.85rem',
              color: '#38bdf8',
              fontWeight: 500,
            }}
          >
            {uploadProgress || '⚡ Convertendo e otimizando para WebP...'}
          </span>
          <span style={{ fontSize: '0.72rem', color: '#6b7280' }}>
            Reduzindo tamanho para envios ultra-rápidos
          </span>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              background: 'rgba(56,189,248,0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#38bdf8',
              marginBottom: '0.2rem',
            }}
          >
            <Upload size={18} />
          </div>
          <span
            style={{
              fontSize: '0.875rem',
              fontWeight: 600,
              color: '#e5e7eb',
            }}
          >
            Clique para escolher uma imagem ou arraste até aqui
          </span>
          <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
            Suporta JPG, PNG, WEBP, GIF ·{' '}
            <strong>Conversão automática para WebP leve</strong>
          </span>
        </div>
      )}
    </div>
  );
}

export function TemplateMediaUploadBox({
  imageUrl,
  compressionInfo,
  uploadingImage,
  uploadProgress,
  fileInputRef,
  onFileChange,
  onDrop,
  onRemoveImage,
}: {
  imageUrl: string;
  compressionInfo: CompressionResult | null;
  uploadingImage: boolean;
  uploadProgress: string;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDrop: (e: React.DragEvent) => void;
  onRemoveImage: () => void;
}) {
  return (
    <div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={onFileChange}
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        style={{ display: 'none' }}
      />

      {imageUrl ? (
        <UploadedMediaPreview
          imageUrl={imageUrl}
          compressionInfo={compressionInfo}
          uploadingImage={uploadingImage}
          fileInputRef={fileInputRef}
          onRemoveImage={onRemoveImage}
        />
      ) : (
        <MediaUploadDropzone
          uploadingImage={uploadingImage}
          uploadProgress={uploadProgress}
          fileInputRef={fileInputRef}
          onDrop={onDrop}
        />
      )}
    </div>
  );
}
