'use client';

import React, { useState } from 'react';
import { Edit3, Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { Instance } from './connections-types';

function ProtectionBadge({ score }: { score: number }) {
  const color = score >= 80 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444';
  const label =
    score >= 80 ? 'Protegido' : score >= 50 ? 'Parcial' : 'Em Risco';
  const Icon = score >= 80 ? ShieldCheck : score >= 50 ? Shield : ShieldAlert;
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        padding: '2px 8px',
        borderRadius: 999,
        background: `${color}18`,
        border: `1px solid ${color}30`,
        fontSize: '0.65rem',
        fontWeight: 700,
        color,
      }}
    >
      <Icon size={11} />
      {label} ({score}%)
    </div>
  );
}

function AvatarEditBadge() {
  return (
    <div
      style={{
        position: 'absolute',
        bottom: 0,
        right: 0,
        background: '#10b981',
        borderRadius: '50%',
        width: '16px',
        height: '16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: '2px solid #1C1E21',
      }}
    >
      <Edit3 size={9} color="#111b21" />
    </div>
  );
}

function InstanceAvatarPhoto({
  inst,
  src,
  isConnected,
  onOpenEditProfile,
  onError,
}: {
  inst: Instance;
  src: string;
  isConnected: boolean;
  onOpenEditProfile: (inst: Instance) => void;
  onError: () => void;
}) {
  return (
    <div
      style={{
        position: 'relative',
        cursor: isConnected ? 'pointer' : 'default',
        flexShrink: 0,
      }}
      onClick={() => isConnected && onOpenEditProfile(inst)}
      title={isConnected ? 'Editar Perfil' : undefined}
    >
      <img
        src={src}
        alt={inst.profileName || inst.name}
        referrerPolicy="no-referrer"
        onError={onError}
        style={{
          width: '48px',
          height: '48px',
          borderRadius: '50%',
          objectFit: 'cover',
          display: 'block',
          border: isConnected
            ? '2px solid #10b981'
            : '2px solid rgba(255,255,255,0.12)',
          opacity: isConnected ? 1 : 0.7,
          transition: 'opacity 0.2s',
        }}
        onMouseEnter={(e) => {
          if (isConnected) e.currentTarget.style.opacity = '0.8';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.opacity = isConnected ? '1' : '0.7';
        }}
      />
      {isConnected && <AvatarEditBadge />}
    </div>
  );
}

function InstanceAvatar({
  inst,
  isConnected,
  onOpenEditProfile,
}: {
  inst: Instance;
  isConnected: boolean;
  onOpenEditProfile: (inst: Instance) => void;
}) {
  const [failedPicUrl, setFailedPicUrl] = useState<string | null>(null);
  const showPhoto = Boolean(
    inst.profilePicUrl && inst.profilePicUrl !== failedPicUrl
  );

  if (showPhoto && inst.profilePicUrl) {
    return (
      <InstanceAvatarPhoto
        inst={inst}
        src={inst.profilePicUrl}
        isConnected={isConnected}
        onOpenEditProfile={onOpenEditProfile}
        onError={() => setFailedPicUrl(inst.profilePicUrl)}
      />
    );
  }

  const initial = (inst.profileName || inst.name)[0]?.toUpperCase() || '?';
  return (
    <div
      onClick={() => isConnected && onOpenEditProfile(inst)}
      style={{
        width: '48px',
        height: '48px',
        borderRadius: '50%',
        background: 'linear-gradient(135deg, #1e293b, #334155)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '1.2rem',
        fontWeight: 700,
        color: isConnected ? '#10b981' : '#6b7280',
        border: isConnected
          ? '2px solid #10b981'
          : '2px solid rgba(255,255,255,0.05)',
        position: 'relative',
        flexShrink: 0,
        cursor: isConnected ? 'pointer' : 'default',
        transition: 'opacity 0.2s',
      }}
      title={isConnected ? 'Editar Perfil' : undefined}
    >
      {initial}
      {isConnected && <AvatarEditBadge />}
    </div>
  );
}

function getStatusVisuals(
  isConnected: boolean,
  hasQrCode: boolean,
  isInitializing: boolean
) {
  if (isConnected) return { color: '#10b981', text: 'ONLINE' };
  if (hasQrCode) return { color: '#3b82f6', text: 'AGUARDANDO LEITURA' };
  if (isInitializing) return { color: '#f59e0b', text: 'CONECTANDO...' };
  return { color: '#ef4444', text: 'DESCONECTADO' };
}

function InstanceStatusRow({
  inst,
  isConnected,
  isInitializing,
}: {
  inst: Instance;
  isConnected: boolean;
  isInitializing: boolean;
}) {
  const { color, text } = getStatusVisuals(
    isConnected,
    Boolean(inst.qrCode),
    isInitializing
  );
  const isUnrepliedPaused =
    isConnected &&
    inst.unrepliedBlockEnabled &&
    inst.unrepliedMsgCount >= inst.maxUnrepliedLimit;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        marginTop: 4,
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
        <span
          style={{
            width: 6,
            height: 6,
            background: color,
            borderRadius: '50%',
            animation: isInitializing ? 'pulse 1.2s infinite' : 'none',
          }}
        />
        <span style={{ fontSize: '0.68rem', fontWeight: 700, color }}>
          {text}
        </span>
      </div>

      {isConnected && inst.protectionScore !== undefined && (
        <ProtectionBadge score={inst.protectionScore} />
      )}

      {isUnrepliedPaused && (
        <div
          style={{
            fontSize: '0.65rem',
            fontWeight: 800,
            padding: '2px 6px',
            borderRadius: '4px',
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#ef4444',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '2px',
            animation: 'pulse 1.5s infinite',
          }}
        >
          🚫 PAUSADO (SEM RESPOSTA)
        </div>
      )}
    </div>
  );
}

export function InstanceCardHeader({
  inst,
  onOpenEditProfile,
}: {
  inst: Instance;
  onOpenEditProfile: (inst: Instance) => void;
}) {
  const isConnected = inst.status === 'CONNECTED';
  const isInitializing = inst.status === 'INITIALIZING';

  return (
    <div
      style={{
        padding: '1.25rem',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        display: 'flex',
        alignItems: 'center',
        gap: '1rem',
      }}
    >
      <InstanceAvatar
        inst={inst}
        isConnected={isConnected}
        onOpenEditProfile={onOpenEditProfile}
      />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <h4
            style={{
              margin: 0,
              fontSize: '0.92rem',
              fontWeight: 700,
              color: 'white',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {inst.profileName || inst.name}
          </h4>
          {isConnected && (
            <button
              type="button"
              onClick={() => onOpenEditProfile(inst)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'rgba(255,255,255,0.45)',
                padding: '2px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.2s',
              }}
              title="Editar Perfil"
            >
              <Edit3 size={11} />
            </button>
          )}
          {inst.profileName && (
            <span
              style={{
                fontSize: '0.65rem',
                padding: '1px 5px',
                background: 'rgba(255,255,255,0.08)',
                borderRadius: '4px',
                color: 'rgba(255,255,255,0.5)',
              }}
            >
              {inst.name}
            </span>
          )}
        </div>

        <div
          style={{
            fontSize: '0.75rem',
            color: 'rgba(255,255,255,0.4)',
            marginTop: 2,
          }}
        >
          {inst.phone ? `+${inst.phone}` : 'Não conectado'}
        </div>

        <InstanceStatusRow
          inst={inst}
          isConnected={isConnected}
          isInitializing={isInitializing}
        />
      </div>
    </div>
  );
}
