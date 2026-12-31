import React, { useState } from 'react';

export interface WarmupChatLog {
  id: string;
  fromInstance: string;
  toPhone: string;
  message: string;
  messageType: string;
  status: string;
  createdAt: string;
  messageId?: string | null;
  senderName?: string | null;
}

export interface WarmupChatCampaign {
  id: string;
  name?: string;
  sourceInstance: string;
  targetInstance?: string | null;
  targetPhone: string;
  targetPhones?: string;
  isGroup?: boolean;
  status: string;
  currentDay: number;
  totalDays: number;
  msgsSentToday: number;
  targetMsgsToday: number;
  heatScore: number;
  lastMessageAt?: string;
}

export interface WarmupContactInfo {
  name: string | null;
  pushName: string | null;
  profilePicUrl: string | null;
  isGroup: boolean;
  groupSubject: string | null;
}

export const WARMUP_MESSAGE_TYPE_ICONS: Record<string, string> = {
  TEXT: '',
  EMOJI: '',
  REACTION: '👍',
  STICKER: '🎭',
  AUDIO: '🎤',
  IMAGE: '📷',
  LOCATION: '📍',
  STATUS: '📖',
};

export function WarmupAvatar({
  src,
  name,
  size = 40,
}: {
  src?: string | null;
  name?: string | null;
  size?: number;
}) {
  const [imgError, setImgError] = useState(false);
  const initials =
    (name || '?')
      .replace(/[^a-zA-Z\u00C0-\u024F\s]/g, '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || '?';
  const colors = [
    '#075e54',
    '#128c7e',
    '#25d366',
    '#7c5b96',
    '#ef4444',
    '#3b82f6',
    '#f59e0b',
  ];
  const colorIdx = (name || '?').charCodeAt(0) % colors.length;

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name || ''}
        onError={() => setImgError(true)}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          flexShrink: 0,
          border: '2px solid rgba(255,255,255,0.15)',
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: colors[colorIdx],
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: size * 0.35,
        fontWeight: 700,
        color: 'white',
        flexShrink: 0,
        border: '2px solid rgba(255,255,255,0.15)',
      }}
    >
      {initials}
    </div>
  );
}
