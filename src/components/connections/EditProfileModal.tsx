'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Edit3, X } from 'lucide-react';
import type { Instance } from './connections-types';
import { ProfileAvatarPicker } from './ProfileAvatarPicker';

export function EditProfileModal({
  instance,
  onClose,
  onSaved,
}: {
  instance: Instance;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [editProfileName, setEditProfileName] = useState(
    instance.profileName || ''
  );
  const [editProfileStatus, setEditProfileStatus] = useState('');
  const [editProfilePic, setEditProfilePic] = useState(
    instance.profilePicUrl || ''
  );
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [editProfileError, setEditProfileError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/whatsapp/instances/${instance.name}`);
        if (res.ok) {
          const data = await res.json();
          if (data.about) setEditProfileStatus(data.about);
          if (data.profileName) setEditProfileName(data.profileName);
          if (data.profilePicUrl) setEditProfilePic(data.profilePicUrl);
        }
      } catch (err) {
        console.error('Erro ao buscar bio do perfil:', err);
      }
    })();
  }, [instance.name]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setEditProfileError('A imagem deve ter no máximo 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') setEditProfilePic(reader.result);
    };
    reader.onerror = () =>
      setEditProfileError('Erro ao ler o arquivo de imagem.');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingProfile(true);
    setEditProfileError('');
    try {
      const payload: Record<string, string> = {
        profileStatus: editProfileStatus.trim(),
      };
      if (editProfileName !== instance.profileName) {
        payload.profileName = editProfileName.trim();
      }
      if (editProfilePic !== instance.profilePicUrl) {
        payload.profilePic = editProfilePic.trim();
      }
      const res = await fetch(`/api/whatsapp/instances/${instance.name}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await onSaved();
      } else {
        const data = await res.json();
        setEditProfileError(data.error || 'Erro ao atualizar dados do perfil.');
      }
    } catch (err) {
      console.error(err);
      setEditProfileError('Erro de conexão ao atualizar perfil.');
    } finally {
      setUpdatingProfile(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(11, 20, 26, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
      }}
    >
      <div
        className="modal-content"
        style={{
          maxWidth: '450px',
          width: '100%',
          background: '#1C1E21',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '16px',
          boxShadow: '0 20px 25px -5px rgba(0,0,0,0.5)',
          overflow: 'hidden',
          padding: '1.5rem',
        }}
      >
        <div
          className="modal-header"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            paddingBottom: '1rem',
            marginBottom: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Edit3 size={18} color="#10b981" />
            <h3
              style={{
                margin: 0,
                fontSize: '1rem',
                fontWeight: 700,
                color: 'white',
              }}
            >
              Editar Perfil — {instance.name}
            </h3>
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.5)',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '50%',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
        >
          <ProfileAvatarPicker
            editProfilePic={editProfilePic}
            editProfileName={editProfileName}
            instanceName={instance.name}
            onPicChange={setEditProfilePic}
            onFileChange={handleFileChange}
          />

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 6,
              }}
            >
              <label
                style={{
                  fontSize: '0.75rem',
                  color: 'rgba(255,255,255,0.6)',
                  margin: 0,
                }}
              >
                Nome de Perfil (WhatsApp)
              </label>
              <span
                style={{
                  fontSize: '0.68rem',
                  color:
                    editProfileName.length > 25
                      ? '#ef4444'
                      : 'rgba(255,255,255,0.3)',
                }}
              >
                {editProfileName.length}/25
              </span>
            </div>
            <input
              type="text"
              maxLength={25}
              required
              placeholder="Nome exibido nos contatos"
              value={editProfileName}
              onChange={(e) => setEditProfileName(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '0.82rem',
                outline: 'none',
              }}
            />
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 6,
              }}
            >
              <label
                style={{
                  fontSize: '0.75rem',
                  color: 'rgba(255,255,255,0.6)',
                  margin: 0,
                }}
              >
                Recado (Status / Bio)
              </label>
              <span
                style={{
                  fontSize: '0.68rem',
                  color:
                    editProfileStatus.length > 139
                      ? '#ef4444'
                      : 'rgba(255,255,255,0.3)',
                }}
              >
                {editProfileStatus.length}/139
              </span>
            </div>
            <input
              type="text"
              maxLength={139}
              placeholder="Recado no perfil (ex: Disponível)"
              value={editProfileStatus}
              onChange={(e) => setEditProfileStatus(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '0.82rem',
                outline: 'none',
              }}
            />
          </div>

          {editProfileError && (
            <div
              style={{
                color: '#ef4444',
                fontSize: '0.78rem',
                padding: '0.6rem 0.8rem',
                background: 'rgba(239,68,68,0.08)',
                border: '1px solid rgba(239,68,68,0.15)',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              {editProfileError}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              gap: '0.75rem',
              marginTop: '0.5rem',
              borderTop: '1px solid rgba(255,255,255,0.05)',
              paddingTop: '1rem',
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              style={{
                flex: 1,
                padding: '0.55rem',
                borderRadius: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
              onClick={onClose}
              disabled={updatingProfile}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{
                flex: 1,
                padding: '0.55rem',
                borderRadius: '8px',
                fontSize: '0.82rem',
                fontWeight: 700,
                background: '#10b981',
                color: '#111b21',
                border: 'none',
                cursor: 'pointer',
              }}
              disabled={updatingProfile || editProfileName.length === 0}
            >
              {updatingProfile ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
