'use client';

import React, { useState } from 'react';

/** Campos amigáveis das mídias do agente (o valor salvo é o JSON em config.agentMedia) */
export function AgentMediaFields({
  value,
  onChange,
}: {
  value: string;
  onChange: (json: string) => void;
}) {
  let media: Record<string, string> = {};
  try {
    const parsed = JSON.parse(value || '{}');
    if (parsed && typeof parsed === 'object') media = parsed;
  } catch {
    media = {};
  }
  const [uploading, setUploading] = useState('');

  const setField = (key: string, val: string) => {
    const next = Object.fromEntries(
      Object.entries({ ...media, [key]: val }).filter(([, v]) => Boolean(v))
    );
    onChange(JSON.stringify(next));
  };

  const upload = async (key: string, file: File) => {
    setUploading(key);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/uploads', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Falha no upload');
      setField(key, data.relativeUrl || data.url);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      alert(`Erro no upload: ${message}`);
    } finally {
      setUploading('');
    }
  };

  const urlField = (
    key: string,
    label: string,
    accept: string,
    placeholder: string
  ) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
      <label style={{ fontSize: '0.8rem', color: '#9ca3af' }}>{label}</label>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <input
          type="text"
          value={media[key] || ''}
          onChange={(e) => setField(key, e.target.value)}
          className="form-control"
          style={{ fontSize: '0.8rem', flex: 1 }}
          placeholder={placeholder}
        />
        <label
          style={{
            cursor: 'pointer',
            fontSize: '0.78rem',
            color: 'var(--primary)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            padding: '0.45rem 0.7rem',
            whiteSpace: 'nowrap',
          }}
        >
          {uploading === key ? 'Enviando...' : 'Enviar arquivo'}
          <input
            type="file"
            accept={accept}
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(key, f);
              e.target.value = '';
            }}
          />
        </label>
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {urlField(
        'welcomeImageUrl',
        'Imagem de abertura / boas-vindas (enviada com o texto de abertura como legenda):',
        'image/*',
        '/api/uploads/... ou https://...'
      )}
      {urlField(
        'zuxoLogoUrl',
        'Imagem do app Zuxo Player (o agente envia quando manda baixar o Zuxo Player):',
        'image/*',
        '/api/uploads/... ou https://...'
      )}
      {urlField(
        'msxIconUrl',
        'Ícone do Media Station X (identificação na loja da TV):',
        'image/*',
        '/api/uploads/... ou https://...'
      )}
      {urlField(
        'msxVideoUrl',
        'Vídeo tutorial do Media Station X:',
        'video/*',
        '/api/uploads/... ou https://...'
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <label style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
          Texto tutorial do Media Station X (enviado junto, antes do ícone e do
          vídeo):
        </label>
        <textarea
          value={media.msxTutorialText || ''}
          onChange={(e) => setField('msxTutorialText', e.target.value)}
          className="form-control"
          style={{
            minHeight: '160px',
            fontSize: '0.85rem',
            resize: 'vertical',
          }}
          placeholder="O passo a passo que o cliente recebe no caminho do Media Station X."
        />
      </div>
    </div>
  );
}
