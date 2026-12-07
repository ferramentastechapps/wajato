'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { StatusMediaUploadField } from './StatusMediaUploadField';
import { CHAT_COLORS } from './chat-styles';

export function StatusPublisherForm({
  activeInst,
  onCancel,
  onPublished,
}: {
  activeInst: string;
  onCancel: () => void;
  onPublished: () => void;
}) {
  const C = CHAT_COLORS;
  const [postType, setPostType] = useState<'text' | 'image' | 'video'>('text');
  const [postContent, setPostContent] = useState('');
  const [postMediaUrl, setPostMediaUrl] = useState('');
  const [postingStatus, setPostingStatus] = useState(false);
  const [selectedStatusFile, setSelectedStatusFile] = useState<File | null>(
    null
  );
  const [uploadedMediaPreview, setUploadedMediaPreview] = useState('');

  const handleStatusFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      alert('O arquivo deve ter no máximo 16MB.');
      return;
    }
    setSelectedStatusFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setUploadedMediaPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async () => {
    try {
      setPostingStatus(true);
      const res = await fetch('/api/chat/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: activeInst,
          type: postType,
          content: postContent,
          mediaUrl:
            postType === 'image' || postType === 'video'
              ? uploadedMediaPreview || postMediaUrl
              : undefined,
        }),
      });
      if (res.ok) {
        setPostContent('');
        setPostMediaUrl('');
        setSelectedStatusFile(null);
        setUploadedMediaPreview('');
        onPublished();
      } else {
        const data = await res.json();
        alert(data.error || 'Erro ao publicar status.');
      }
    } catch (err) {
      console.error('Erro ao postar status:', err);
    } finally {
      setPostingStatus(false);
    }
  };

  return (
    <div
      style={{
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        justifyContent: 'space-between',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          maxHeight: '420px',
          overflowY: 'auto',
          paddingRight: '0.4rem',
          marginBottom: '1rem',
        }}
      >
        <h3
          style={{
            margin: '0 0 1.2rem 0',
            fontSize: '1.05rem',
            color: 'white',
            fontWeight: 700,
          }}
        >
          Enviar Atualização de Status
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
              Tipo de Status
            </label>
            <div style={{ display: 'flex', gap: 10 }}>
              {(
                [
                  { id: 'text', label: 'Apenas Texto' },
                  { id: 'image', label: 'Imagem com Legenda' },
                  { id: 'video', label: 'Vídeo com Legenda' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPostType(opt.id)}
                  style={{
                    flex: 1,
                    padding: '0.45rem',
                    borderRadius: 8,
                    border: '1px solid rgba(255,255,255,0.1)',
                    background: postType === opt.id ? C.green : '#1C1E21',
                    color: postType === opt.id ? '#101114' : 'white',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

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
              {postType === 'text'
                ? 'Texto do Status'
                : postType === 'image'
                  ? 'Legenda da Imagem'
                  : 'Legenda do Vídeo'}
            </label>
            <textarea
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder={
                postType === 'text'
                  ? 'O que você está pensando hoje?'
                  : postType === 'image'
                    ? 'Insira a legenda que acompanhará a foto...'
                    : 'Insira a legenda que acompanhará o vídeo...'
              }
              maxLength={postType === 'text' ? 240 : 1000}
              style={{
                width: '100%',
                height: '100px',
                padding: '0.65rem 0.8rem',
                background: '#1C1E21',
                border: '1px solid rgba(255,255,255,0.06)',
                borderRadius: 8,
                color: 'white',
                fontSize: '0.82rem',
                outline: 'none',
              }}
            />
          </div>

          {(postType === 'image' || postType === 'video') && (
            <StatusMediaUploadField
              postType={postType}
              selectedStatusFile={selectedStatusFile}
              uploadedMediaPreview={uploadedMediaPreview}
              postMediaUrl={postMediaUrl}
              onFileChange={handleStatusFileChange}
              onMediaUrlChange={(url) => {
                setPostMediaUrl(url);
                setSelectedStatusFile(null);
                setUploadedMediaPreview('');
              }}
            />
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
        <button
          type="button"
          onClick={onCancel}
          style={{
            flex: 1,
            padding: '0.55rem',
            borderRadius: 8,
            background: 'rgba(255,255,255,0.05)',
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
          disabled={
            postingStatus ||
            !postContent.trim() ||
            ((postType === 'image' || postType === 'video') &&
              !postMediaUrl.trim() &&
              !uploadedMediaPreview)
          }
          onClick={handlePublish}
          style={{
            flex: 1,
            padding: '0.55rem',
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
          {postingStatus ? (
            <Loader2 size={14} className="animate-spin" />
          ) : null}
          {postingStatus ? 'Publicando...' : 'Publicar Status'}
        </button>
      </div>
    </div>
  );
}
