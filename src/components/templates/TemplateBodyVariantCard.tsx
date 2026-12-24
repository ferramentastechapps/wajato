'use client';

import React, { useState } from 'react';
import { Image, Upload, X } from 'lucide-react';
import type { TemplateBodyVariantMedia } from './template-types';
import { convertImageToJpeg } from '@/lib/image-compressor';

export function TemplateBodyVariantCard({
  index,
  variant,
  onVariantChange,
  onRemoveVariant,
  onVariantFocus,
}: {
  index: number;
  variant: TemplateBodyVariantMedia;
  onVariantChange: (index: number, val: TemplateBodyVariantMedia) => void;
  onRemoveVariant: (index: number) => void;
  onVariantFocus: (idx: number) => void;
}) {
  const [uploading, setUploading] = useState(false);

  const handleImageUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) return;

    setUploading(true);
    try {
      const result = await convertImageToJpeg(file, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.88,
      });

      const formData = new FormData();
      formData.append('file', result.file);
      const res = await fetch('/api/uploads', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        onVariantChange(index, { ...variant, imageUrl: data.url });
      }
    } catch (err) {
      console.error('Upload failed', err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      style={{
        background: 'rgba(0,0,0,0.15)',
        border: '1px solid rgba(52,211,153,0.08)',
        borderRadius: '10px',
        padding: '0.9rem',
        animation: 'fadeBodyVariant 0.2s ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.5rem',
        }}
      >
        <span
          style={{
            fontSize: '0.72rem',
            color: '#34d399',
            fontWeight: 700,
            background: 'rgba(52,211,153,0.1)',
            padding: '0.1rem 0.4rem',
            borderRadius: '4px',
          }}
        >
          Versão {index + 2}
        </span>
        <button
          type="button"
          onClick={() => onRemoveVariant(index)}
          style={{
            background: 'none',
            border: 'none',
            color: '#ef4444',
            cursor: 'pointer',
            padding: '0.2rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.2rem',
            fontSize: '0.7rem',
            opacity: 0.8,
          }}
        >
          <X size={13} /> Remover
        </button>
      </div>

      {/* Image upload */}
      <div style={{ marginBottom: '0.5rem' }}>
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            cursor: uploading ? 'wait' : 'pointer',
            fontSize: '0.7rem',
            color: '#9ca3af',
            padding: '0.5rem',
            border: '1px dashed rgba(52,211,153,0.2)',
            borderRadius: '6px',
            background: variant.imageUrl
              ? 'rgba(52,211,153,0.05)'
              : 'rgba(0,0,0,0.1)',
          }}
        >
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImageUpload(file);
            }}
            style={{ display: 'none' }}
            disabled={uploading}
          />
          {uploading ? (
            <>
              <Upload size={14} className="spin" style={{ color: '#38bdf8' }} />
              <span style={{ color: '#38bdf8' }}>Convertendo JPG...</span>
            </>
          ) : variant.imageUrl ? (
            <>
              <Image size={14} style={{ color: '#34d399' }} />
              <span style={{ color: '#34d399' }}>Imagem JPG anexada</span>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onVariantChange(index, { ...variant, imageUrl: null });
                }}
                style={{
                  marginLeft: 'auto',
                  background: 'none',
                  border: 'none',
                  color: '#ef4444',
                  cursor: 'pointer',
                  fontSize: '0.65rem',
                }}
              >
                Remover
              </button>
            </>
          ) : (
            <>
              <Upload size={14} />
              <span>Anexar imagem (opcional)</span>
            </>
          )}
        </label>
      </div>

      <textarea
        className="input-control"
        rows={6}
        placeholder={`Versão alternativa ${index + 2} do texto...\n\nUse {{nome}}, {{link}} e Spintax {op1|op2} para personalizar.`}
        value={variant.text}
        onChange={(e) => {
          onVariantChange(index, { ...variant, text: e.target.value });
          onVariantFocus(index + 1);
        }}
        onFocus={() => onVariantFocus(index + 1)}
        style={{
          fontSize: '0.82rem',
          resize: 'vertical',
          width: '100%',
          background: 'rgba(0,0,0,0.2)',
          lineHeight: '1.4',
          fontFamily: 'inherit',
        }}
      />
    </div>
  );
}
