export interface WhatsAppInstance {
  id: string;
  name: string;
  status: string;
  phone: string | null;
  profileName: string | null;
  profilePicUrl: string | null;
  isOfficial?: boolean;
}

export interface Chat {
  id: string;
  name?: string;
  unreadCount?: number;
  conversationTimestamp?: number;
  lastMessage?: string;
  phoneNumber?: string;
  profilePicUrl?: string | null;
  instanceName?: string;
  stage?: { id: string; name: string; color: string } | null;
  tags?: string[];
  value?: number;
  optOut?: boolean;
  chatbotPausedUntil?: string | null;
  hasReplied?: boolean;
}

export interface MessageContent {
  conversation?: string;
  extendedTextMessage?: { text?: string };
  imageMessage?: { caption?: string; mimetype?: string };
  videoMessage?: { caption?: string; mimetype?: string };
  audioMessage?: { mimetype?: string; seconds?: number };
  documentMessage?: { title?: string; mimetype?: string; fileName?: string };
  stickerMessage?: { mimetype?: string };
  reactionMessage?: { text?: string };
  viewOnceMessage?: { message?: MessageContent };
  viewOnceMessageV2?: { message?: MessageContent };
  viewOnceMessageV2Extension?: { message?: MessageContent };
  contactMessage?: { displayName?: string; vcard?: string };
  contactsArrayMessage?: {
    contacts?: Array<{ displayName?: string; vcard?: string }>;
  };
}

export interface Message {
  key: {
    id: string;
    fromMe: boolean;
    remoteJid: string;
    participant?: string;
  };
  message?: MessageContent;
  mediaUrl?: string;
  text?: string;
  messageTimestamp?: number;
  pushName?: string;
  participant?: string;
  status?: string | number;
}

export interface CrmStage {
  id: string;
  name: string;
  color: string;
}

export interface CrmContactData {
  id?: string;
  stageId?: string | null;
  value?: number;
  notes?: string;
  tags?: string[];
  optOut?: boolean;
  chatbotPausedUntil?: string | null;
  preferredInstanceName?: string | null;
}

export interface QuickTemplate {
  id: string;
  name: string;
  body: string;
}

export interface LightboxMedia {
  url: string;
  caption?: string;
  type?: 'image' | 'video';
}

export interface StatusStory {
  id: string;
  mediaType: 'text' | 'image' | 'video';
  content?: string;
  mediaUrl?: string;
  createdAt: string;
}

export interface StatusContact {
  senderJid: string;
  senderName: string;
  profilePicUrl?: string | null;
  statuses: StatusStory[];
}

export interface GroupMember {
  id: string;
  name?: string;
  admin?: string;
}

export interface ContactGroupOption {
  id: string;
  name: string;
}

const AVATAR_COLORS = [
  '#e17055',
  '#00b894',
  '#0984e3',
  '#6c5ce7',
  '#fd79a8',
  '#fdcb6e',
  '#00cec9',
  '#d63031',
  '#a29bfe',
  '#74b9ff',
];

export function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = name.charCodeAt(i) + ((h << 5) - h);
  }
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

export function initials(name: string): string {
  if (!name) return '?';
  const p = name.trim().split(/\s+/);
  return p.length >= 2
    ? (p[0][0] + p[1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export function unwrapViewOnce(message?: MessageContent): {
  messageObj?: MessageContent;
  isViewOnce: boolean;
} {
  let messageObj = message;
  let isViewOnce = false;
  if (messageObj?.viewOnceMessage?.message) {
    messageObj = messageObj.viewOnceMessage.message;
    isViewOnce = true;
  } else if (messageObj?.viewOnceMessageV2?.message) {
    messageObj = messageObj.viewOnceMessageV2.message;
    isViewOnce = true;
  } else if (messageObj?.viewOnceMessageV2Extension?.message) {
    messageObj = messageObj.viewOnceMessageV2Extension.message;
    isViewOnce = true;
  }
  return { messageObj, isViewOnce };
}

export function getMsgText(msg: Message): string {
  const { messageObj } = unwrapViewOnce(msg.message);
  return (
    messageObj?.conversation ||
    messageObj?.extendedTextMessage?.text ||
    msg.text ||
    ''
  );
}

export function playPing(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.type = 'sine';
    o.frequency.setValueAtTime(1320, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.22, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    o.start(ctx.currentTime);
    o.stop(ctx.currentTime + 0.35);
  } catch {}
}

export function fmtTime(ts?: number): string {
  return ts
    ? new Date(ts * 1000).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
}

export function fmtDate(ts?: number): string {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  const t = new Date();
  const y = new Date();
  y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return fmtTime(ts);
  if (d.toDateString() === y.toDateString()) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function dateLabel(ts: number): string {
  const d = new Date(ts * 1000);
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Hoje';
  if (d.toDateString() === yest.toDateString()) return 'Ontem';
  return d.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function chatDisplayName(chat: Chat): string {
  if (chat.name && !chat.name.includes('@')) return chat.name;
  return chat.phoneNumber ? `+${chat.phoneNumber}` : chat.id.split('@')[0];
}
