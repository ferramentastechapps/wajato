'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Image as ImageIcon,
  Link as LinkIcon,
  Upload,
} from 'lucide-react';
import {
  convertImageToWebP,
  formatBytes,
  type CompressionResult,
} from '@/lib/image-compressor';
import { logger } from '@/lib/logger';
import { TemplateMediaUploadBox } from './TemplateMediaUploadBox';

function MediaSectionHeader({
  imageUploadMode,
  onImageUploadModeChange,
}: {
  imageUploadMode: 'upload' | 'url';
  onImageUploadModeChange: (mode: 'upload' | 'url') => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '0.75rem',
      }}
    >
      <div>
        <label
          className="form-label"
          style={{
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontWeight: 600,
          }}
        >
          <ImageIcon size={16} style={{ color: '#38bdf8' }} />
          Imagem do Template Principal (Mídia WhatsApp)
        </label>
        <p
          style={{
            fontSize: '0.725rem',
            color: '#9ca3af',
            margin: '0.15rem 0 0 0',
          }}
        >
          Opcional. Imagens enviadas são convertidas automaticamente para{' '}
          <strong>WebP ultra-leve</strong> para disparos rápidos.
        </p>
      </div>

      <div
        style={{
          display: 'flex',
          background: 'rgba(0,0,0,0.3)',
          borderRadius: '8px',
          padding: '2px',
          border: '1px solid var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => onImageUploadModeChange('upload')}
          style={{
            padding: '0.25rem 0.6rem',
            fontSize: '0.75rem',
            fontWeight: imageUploadMode === 'upload' ? 600 : 400,
            background:
              imageUploadMode === 'upload'
                ? 'rgba(56,189,248,0.2)'
                : 'transparent',
            color: imageUploadMode === 'upload' ? '#38bdf8' : '#9ca3af',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.25rem',
          }}
        >
          <Upload size={12} />
          Upload / WebP
        </button>
        <button
          type="button"
          onClick={() => onImageUploadModeChange('url')}
          style={{
            padding: '0.25rem 0.6rem',
            fontSize: '0.75rem',
            fontWeight: imageUploadMode === 'url' ? 600 : 400,
            background:
              imageUploadMode === 'url'
                ? 'rgba(56,189,248,0.2)'
                : 'transparent',
            color: imageUploadMode === 'url' ? '#38bdf8' : '#9ca3af',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.25rem',
          }}
        >
          <LinkIcon size={12} />
          URL Externa
        </button>
      </div>
    </div>
  );
}

export function TemplateMediaSection({
  imageUrl,
  onImageUrlChange,
  imageUploadMode,
  onImageUploadModeChange,
  isSubmitting,
}: {
  imageUrl: string;
  onImageUrlChange: (url: string) => void;
  imageUploadMode: 'upload' | 'url';
  onImageUploadModeChange: (mode: 'upload' | 'url') => void;
  isSubmitting: boolean;
}) {
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [compressionInfo, setCompressionInfo] =
    useState<CompressionResult | null>(null);
  const [imageUploadError, setImageUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processAndUploadFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setImageUploadError(
        'Por favor, selecione um arquivo de imagem válido (JPG, PNG, WebP, GIF).'
      );
      return;
    }

    setUploadingImage(true);
    setImageUploadError('');
    setUploadProgress('⚡ Convertendo e otimizando para WebP...');

    try {
      const result = await convertImageToWebP(file, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.85,
      });
      setCompressionInfo(result);
      setUploadProgress(
        `📤 Enviando WebP (${formatBytes(result.compressedSize)})...`
      );

      const formData = new FormData();
      formData.append('file', result.file);

      const res = await fetch('/api/uploads', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Falha no upload da imagem');

      onImageUrlChange(data.url);
    } catch (err: unknown) {
      logger.error('Erro ao processar imagem', { err });
      setImageUploadError(
        err instanceof Error ? err.message : 'Erro ao converter/enviar imagem'
      );
    } finally {
      setUploadingImage(false);
      setUploadProgress('');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processAndUploadFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) processAndUploadFile(file);
  };

  const handleRemoveImage = () => {
    onImageUrlChange('');
    setCompressionInfo(null);
    setImageUploadError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div
      className="form-group"
      style={{
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid var(--border)',
        borderRadius: '12px',
        padding: '1rem',
      }}
    >
      <MediaSectionHeader
        imageUploadMode={imageUploadMode}
        onImageUploadModeChange={onImageUploadModeChange}
      />

      {imageUploadError && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.6rem 0.8rem',
            background: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.25)',
            borderRadius: '8px',
            marginBottom: '0.75rem',
            color: '#fca5a5',
            fontSize: '0.8rem',
          }}
        >
          <AlertCircle size={14} style={{ flexShrink: 0 }} />
          {imageUploadError}
        </div>
      )}

      {imageUploadMode === 'upload' ? (
        <TemplateMediaUploadBox
          imageUrl={imageUrl}
          compressionInfo={compressionInfo}
          uploadingImage={uploadingImage}
          uploadProgress={uploadProgress}
          fileInputRef={fileInputRef}
          onFileChange={handleFileChange}
          onDrop={handleDrop}
          onRemoveImage={handleRemoveImage}
        />
      ) : (
        <div style={{ position: 'relative' }}>
          <LinkIcon
            size={16}
            style={{
              position: 'absolute',
              left: '0.75rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#6b7280',
            }}
          />
          <input
            type="url"
            className="input-control"
            style={{ paddingLeft: '2.5rem' }}
            placeholder="https://exemplo.com/imagem.webp ou .jpg"
            value={imageUrl}
            onChange={(e) => {
              onImageUrlChange(e.target.value);
              setCompressionInfo(null);
            }}
            disabled={isSubmitting}
          />
        </div>
      )}
    </div>
  );
}
