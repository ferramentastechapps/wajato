'use client';

import React from 'react';
import { Edit3 } from 'lucide-react';

export function ProfileAvatarPicker({
  editProfilePic,
  editProfileName,
  instanceName,
  onPicChange,
  onFileChange,
}: {
  editProfilePic: string;
  editProfileName: string;
  instanceName: string;
  onPicChange: (url: string) => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.75rem',
      }}
    >
      <div style={{ position: 'relative', width: '90px', height: '90px' }}>
        {editProfilePic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={editProfilePic}
            alt="Preview Avatar"
            style={{
              width: '90px',
              height: '90px',
              borderRadius: '50%',
              objectFit: 'cover',
              border: '3px solid #10b981',
            }}
          />
        ) : (
          <div
            style={{
              width: '90px',
              height: '90px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #1e293b, #334155)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2rem',
              fontWeight: 700,
              color: '#10b981',
              border: '3px solid rgba(255,255,255,0.05)',
            }}
          >
            {editProfileName
              ? editProfileName[0]?.toUpperCase()
              : instanceName[0]?.toUpperCase()}
          </div>
        )}
        <label
          htmlFor="profile-pic-file"
          style={{
            position: 'absolute',
            bottom: 0,
            right: 0,
            background: '#10b981',
            borderRadius: '50%',
            width: '28px',
            height: '28px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '3px solid #1C1E21',
            cursor: 'pointer',
          }}
        >
          <Edit3 size={12} color="#111b21" />
          <input
            type="file"
            id="profile-pic-file"
            accept="image/*"
            onChange={onFileChange}
            style={{ display: 'none' }}
          />
        </label>
      </div>
      <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.45)' }}>
        Clique no ícone para fazer upload de uma imagem (máx. 2MB)
      </span>
      <div style={{ width: '100%', marginTop: '0.25rem' }}>
        <label
          style={{
            fontSize: '0.72rem',
            color: 'rgba(255,255,255,0.5)',
            marginBottom: 4,
            display: 'block',
          }}
        >
          Ou insira uma URL de Imagem Pública
        </label>
        <input
          type="text"
          value={editProfilePic.startsWith('data:') ? '' : editProfilePic}
          onChange={(e) => onPicChange(e.target.value)}
          placeholder="https://exemplo.com/minha-foto.jpg"
          style={{
            width: '100%',
            padding: '0.45rem 0.6rem',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '6px',
            color: '#fff',
            fontSize: '0.8rem',
            outline: 'none',
          }}
        />
      </div>
    </div>
  );
}
