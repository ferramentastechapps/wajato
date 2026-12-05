'use client';

import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '@/components/layout/AppLayout';
import {
  MessageSquare, Send, User, Users, Loader2, AlertCircle, Search,
  Paperclip, Smile, MoreVertical, Phone, Video as VideoIcon,
  CheckCheck, Check, Clock, FileText, Play, Pause, Download, Volume2, X,
  ChevronDown, Reply, Copy, Star, Forward, Info, CircleDot, Plus, UserPlus,
  Columns, DollarSign, Tag, StickyNote, Zap, ExternalLink, Bot, Image as ImageIcon,
} from 'lucide-react';

// ─── Types ─────────────────────────────────────────────────────────────────

interface WhatsAppInstance {
  id: string;
  name: string;
  status: string;
  phone: string | null;
  profileName: string | null;
  profilePicUrl: string | null;
}

interface Chat {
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
}

interface Message {
  key: { id: string; fromMe: boolean; remoteJid: string; participant?: string };
  message?: {
    conversation?: string;
    extendedTextMessage?: { text?: string };
    imageMessage?: { caption?: string; mimetype?: string };
    videoMessage?: { caption?: string; mimetype?: string };
    audioMessage?: { mimetype?: string; seconds?: number };
    documentMessage?: { title?: string; mimetype?: string; fileName?: string };
    stickerMessage?: { mimetype?: string };
    viewOnceMessage?: { message?: any };
    viewOnceMessageV2?: { message?: any };
    viewOnceMessageV2Extension?: { message?: any };
    contactMessage?: { displayName?: string; vcard?: string };
    contactsArrayMessage?: { contacts?: Array<{ displayName?: string; vcard?: string }> };
  };
  text?: string;
  messageTimestamp?: number;
  pushName?: string;
  participant?: string;
  status?: string | number;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  '#e17055','#00b894','#0984e3','#6c5ce7','#fd79a8',
  '#fdcb6e','#00cec9','#d63031','#a29bfe','#74b9ff',
];

function avatarColor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function initials(name: string) {
  if (!name) return '?';
  const p = name.trim().split(/\s+/);
  return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
}

function getMsgText(msg: Message) {
  let messageObj = msg.message;
  if (messageObj?.viewOnceMessage?.message) {
    messageObj = messageObj.viewOnceMessage.message;
  } else if (messageObj?.viewOnceMessageV2?.message) {
    messageObj = messageObj.viewOnceMessageV2.message;
  } else if (messageObj?.viewOnceMessageV2Extension?.message) {
    messageObj = messageObj.viewOnceMessageV2Extension.message;
  }
  return messageObj?.conversation || messageObj?.extendedTextMessage?.text || msg.text || '';
}

function playPing() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = 'sine';
    o.frequency.setValueAtTime(1320, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.22, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.35);
  } catch {}
}

function renderMessageStatus(msg: Message) {
  const st = msg.status;
  const isTemp = msg.key.id && msg.key.id.length < 15;
  
  if (isTemp || st === 'PENDING' || st === 0) {
    return (
      <span title="Enviando/Pendente..." style={{ display: 'inline-flex' }}>
        <Clock size={11} color="rgba(255,255,255,0.4)" />
      </span>
    );
  }
  if (st === 'SERVER_ACK' || st === 1) {
    return (
      <span title="Enviado ao servidor" style={{ display: 'inline-flex' }}>
        <Check size={11} color="rgba(255,255,255,0.55)" />
      </span>
    );
  }
  if (st === 'DELIVERY_ACK' || st === 2) {
    return (
      <span title="Entregue" style={{ display: 'inline-flex' }}>
        <CheckCheck size={11} color="rgba(255,255,255,0.55)" />
      </span>
    );
  }
  if (st === 'READ' || st === 3) {
    return (
      <span title="Lido" style={{ display: 'inline-flex' }}>
        <CheckCheck size={11} color="#53bdeb" />
      </span>
    );
  }
  return (
    <span title="Enviado" style={{ display: 'inline-flex' }}>
      <CheckCheck size={11} color="rgba(255,255,255,0.55)" />
    </span>
  );
}

// ─── Emojis ─────────────────────────────────────────────────────────────────

const EMOJIS = [
  '😀','😃','😄','😁','😆','😅','😂','🤣','😊','😇','🙂','🙃','😉','😍','🥰','😘',
  '😋','😛','😜','🤪','🤩','🥳','😎','🤓','😏','😒','😔','😟','😢','😭','😤','😠',
  '🤬','🤯','😱','😨','😰','😥','🤗','🤔','🤭','🤫','🙄','😮','🥱','😴','🤤','😇',
  '👍','👎','👌','✌️','🤞','🤟','🤙','👋','✋','🖐️','💪','🙏','🤝','👏','🙌','🤲',
  '❤️','🧡','💛','💚','💙','💜','🖤','🤍','💕','💞','💓','💗','💖','💘','💝','💔',
  '🔥','⭐','✨','💥','🎉','🎊','🎈','🏆','💯','✅','❌','❓','💬','🔔','🎁','🌈',
  '☀️','🌙','⚡','💫','🌸','🍕','🍔','🍺','🎵','🎶','🚀','⚽','🏀','🎮','📱','💻',
];

// ─── Avatar Component ────────────────────────────────────────────────────────

function Avatar({ name, src, size = 42 }: { name: string; src?: string | null; size?: number }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          objectFit: 'cover',
          flexShrink: 0,
        }}
      />
    );
  }
  const bg = avatarColor(name || '?');
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', background: bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      fontWeight: 700, color: 'white', userSelect: 'none',
      fontSize: size < 36 ? '0.68rem' : size < 52 ? '0.84rem' : '1.2rem',
    }}>
      {initials(name || '?')}
    </div>
  );
}

// ─── Audio Player ────────────────────────────────────────────────────────────

function AudioPlayer({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(0);
  const [rate, setRate] = useState<number>(1);

  const toggle = () => {
    if (!ref.current) return;
    playing ? ref.current.pause() : ref.current.play().catch(console.error);
  };

  const toggleRate = () => {
    const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(next);
    if (ref.current) {
      ref.current.playbackRate = next;
    }
  };

  useEffect(() => {
    const a = ref.current; if (!a) return;
    const p = () => setPlaying(true), pa = () => setPlaying(false),
      t = () => setCur(a.currentTime), m = () => setDur(a.duration),
      e = () => { setPlaying(false); setCur(0); };
    a.addEventListener('play', p); a.addEventListener('pause', pa);
    a.addEventListener('timeupdate', t); a.addEventListener('loadedmetadata', m);
    a.addEventListener('ended', e);
    return () => {
      a.removeEventListener('play', p); a.removeEventListener('pause', pa);
      a.removeEventListener('timeupdate', t); a.removeEventListener('loadedmetadata', m);
      a.removeEventListener('ended', e);
    };
  }, []);

  const fmt = (v: number) => isNaN(v) ? '0:00' : `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.45rem 0.75rem', background: 'rgba(255,255,255,0.06)', borderRadius: 12, minWidth: 260 }}>
      <audio ref={ref} src={src} preload="metadata" />
      <button type="button" onClick={toggle} style={{ width: 34, height: 34, borderRadius: '50%', border: 'none', background: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#0f172a', flexShrink: 0 }}>
        {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" style={{ marginLeft: 2 }} />}
      </button>
      <div style={{ flex: 1 }}>
        <div style={{ height: 5, background: 'rgba(255,255,255,0.15)', borderRadius: 3, cursor: 'pointer' }}
          onClick={e => {
            if (!ref.current || !dur) return;
            const r = e.currentTarget.getBoundingClientRect();
            ref.current.currentTime = ((e.clientX - r.left) / r.width) * dur;
          }}>
          <div style={{ height: '100%', background: '#3b82f6', borderRadius: 3, width: `${dur ? (cur / dur) * 100 : 0}%`, transition: 'width 0.1s linear' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.64rem', color: 'rgba(255,255,255,0.45)', marginTop: 3 }}>
          <span>{fmt(cur)}</span><span>{fmt(dur)}</span>
        </div>
      </div>
      <button
        type="button"
        onClick={toggleRate}
        style={{
          background: rate > 1 ? 'rgba(59, 130, 246,0.2)' : 'rgba(255,255,255,0.08)',
          border: '1px solid ' + (rate > 1 ? 'rgba(59, 130, 246,0.4)' : 'rgba(255,255,255,0.12)'),
          borderRadius: 6,
          padding: '2px 7px',
          color: rate > 1 ? '#3b82f6' : 'rgba(255,255,255,0.7)',
          fontSize: '0.7rem',
          fontWeight: 700,
          cursor: 'pointer'
        }}
        title="Velocidade do áudio"
      >
        {rate}x
      </button>
      <Volume2 size={13} color="rgba(255,255,255,0.4)" />
    </div>
  );
}

// ─── Date Separator ──────────────────────────────────────────────────────────

function DateSep({ label }: { label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0.75rem 0', gap: '0.75rem' }}>
      <div style={{ height: 1, flex: 1, background: 'rgba(255,255,255,0.06)' }} />
      <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.45)', background: '#182229', padding: '3px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)', whiteSpace: 'nowrap', fontWeight: 600 }}>
        {label}
      </span>
      <div style={{ height: 1, flex: 1, background: 'rgba(255,255,255,0.06)' }} />
    </div>
  );
}

// ─── Skeleton ────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <>
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1rem', borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
          <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', flexShrink: 0, animation: 'wa-pulse 1.6s ease-in-out infinite' }} />
          <div style={{ flex: 1 }}>
            <div style={{ height: 12, background: 'rgba(255,255,255,0.05)', borderRadius: 6, width: `${50 + (i * 13) % 35}%`, marginBottom: 8, animation: 'wa-pulse 1.6s ease-in-out infinite' }} />
            <div style={{ height: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 6, width: `${65 + (i * 7) % 25}%`, animation: 'wa-pulse 1.6s ease-in-out 0.4s infinite' }} />
          </div>
        </div>
      ))}
    </>
  );
}

// ─── Theme Colors ────────────────────────────────────────────────────────────

const C = {
  bg: '#101114', sidebar: '#151619', panel: '#1C1E21',
  input: '#0B0C0E', green: '#3b82f6', accent: '#0ea5e9',
  myBubble: '#2563eb', theirBubble: '#1C1E21',
};

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function ChatPage() {
  const router = useRouter();

  // State
  const [instances, setInstances] = useState<WhatsAppInstance[]>([]);
  const [selInstance, setSelInstance] = useState('');
  const [chats, setChats] = useState<Chat[]>([]);
  const [selChat, setSelChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMsg, setNewMsg] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'groups' | 'ai'>('all');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [hoverMsg, setHoverMsg] = useState<string | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; msg: Message } | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [loadingInstances, setLoadingInstances] = useState(true);
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Lightbox modal state
  const [lightboxMedia, setLightboxMedia] = useState<{ url: string; caption?: string; type?: 'image' | 'video' } | null>(null);

  // Attachment upload states
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState<string>('');
  const [attachmentCaption, setAttachmentCaption] = useState<string>('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Status updates states
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusesList, setStatusesList] = useState<any[]>([]);
  const [loadingStatuses, setLoadingStatuses] = useState(false);
  const [selectedContactJid, setSelectedContactJid] = useState<string | null>(null);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0);
  const [postType, setPostType] = useState<'text' | 'image' | 'video'>('text');
  const [postContent, setPostContent] = useState('');
  const [postMediaUrl, setPostMediaUrl] = useState('');
  const [postingStatus, setPostingStatus] = useState(false);
  const [selectedStatusFile, setSelectedStatusFile] = useState<File | null>(null);
  const [uploadedMediaPreview, setUploadedMediaPreview] = useState<string>('');
  const [statusUploadError, setStatusUploadError] = useState<string>('');

  // CRM / Contact Editing states
  const [showEditContactModal, setShowEditContactModal] = useState(false);
  const [editingContact, setEditingContact] = useState({ phone: '', name: '', tags: '', groupId: '' });
  const [contactGroups, setContactGroups] = useState<any[]>([]);
  const [savingContact, setSavingContact] = useState(false);

  // CRM Intelligence & Pipeline Integration
  const [crmStages, setCrmStages] = useState<Array<{ id: string; name: string; color: string }>>([]);
  const [crmData, setCrmData] = useState<{
    id?: string;
    stageId?: string | null;
    value?: number;
    notes?: string;
    tags?: string[];
    optOut?: boolean;
    chatbotPausedUntil?: string | null;
  } | null>(null);
  const [loadingCrm, setLoadingCrm] = useState(false);
  const [savingCrm, setSavingCrm] = useState(false);
  const [crmToast, setCrmToast] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [valueDraft, setValueDraft] = useState<number | ''>('');

  // Quick Replies states
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [templates, setTemplates] = useState<Array<{ id: string; name: string; body: string }>>([]);
  const [quickSearch, setQuickSearch] = useState('');

  // Group Members states
  const [groupMembers, setGroupMembers] = useState<any[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // Refs
  const msgEndRef = useRef<HTMLDivElement>(null);
  const msgAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const prevMsgLen = useRef(0);

  // ─── Initial Instances Load ────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        setLoadingInstances(true);
        const r = await fetch('/api/whatsapp/instances');
        if (r.ok) {
          const d = await r.json();
          const conn = d.filter((i: WhatsAppInstance) => i.status === 'CONNECTED');
          setInstances(conn);
          if (conn.length > 1) {
            setSelInstance('all'); // Omnichannel multi-chip view by default
          } else if (conn.length === 1) {
            setSelInstance(conn[0].name);
          }
        }
      } catch {}
      finally { setLoadingInstances(false); }
    })();
  }, []);

  // ─── CRM & Templates Initial Load ──────────────────────────────────────────
  useEffect(() => {
    async function loadCrmAndTemplates() {
      try {
        const [stRes, tplRes] = await Promise.all([
          fetch('/api/crm/stages'),
          fetch('/api/templates'),
        ]);
        if (stRes.ok) {
          const stData = await stRes.json();
          setCrmStages(stData.stages || []);
        }
        if (tplRes.ok) {
          const tplData = await tplRes.json();
          setTemplates(tplData.templates || []);
        }
      } catch (err) {
        console.error('Erro ao buscar estágios/templates:', err);
      }
    }
    loadCrmAndTemplates();
  }, []);

  // ─── Deep Linking via URL (?phone=...) ─────────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetPhone = params.get('phone');
    if (!targetPhone) return;

    const cleanTarget = targetPhone.replace(/\D/g, '');
    if (!cleanTarget) return;

    const found = chats.find(c => {
      const p = (c.phoneNumber || c.id || '').replace(/\D/g, '');
      return p === cleanTarget || p.endsWith(cleanTarget) || cleanTarget.endsWith(p);
    });

    if (found) {
      if (!selChat || selChat.id !== found.id) {
        openChat(found);
      }
    } else if (!selChat) {
      const virtualChat: Chat = {
        id: `${cleanTarget}@s.whatsapp.net`,
        phoneNumber: cleanTarget,
        name: `+${cleanTarget}`,
        unreadCount: 0,
      };
      openChat(virtualChat);
    }
  }, [chats]);

  // ─── Chats Polling ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!selInstance) return;

    async function load(initial = false) {
      try {
        if (initial) setLoadingChats(true);
        const r = await fetch(`/api/chat/chats?instanceName=${selInstance}`);
        if (r.ok) {
          const d = await r.json();
          setChats(prev => JSON.stringify(prev) !== JSON.stringify(d) ? d : prev);
        }
      } catch {}
      finally { if (initial) setLoadingChats(false); }
    }
    load(true);
    const iv = setInterval(() => load(), 7000);
    return () => clearInterval(iv);
  }, [selInstance]);

  // ─── Messages Polling ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!selChat) return;
    const jid = selChat.id;
    const instName = selChat.instanceName || selInstance || 'all';

    async function load(initial = false) {
      try {
        if (initial) setLoadingMsgs(true);
        const r = await fetch(`/api/chat/messages?instanceName=${instName}&remoteJid=${jid}`);
        if (r.ok) {
          const d = await r.json();
          const sorted = Array.isArray(d) ? d.reverse() : [];
          setMessages(prev => {
            const changed = prev.length !== sorted.length ||
              (sorted.length > 0 && prev.length > 0 && prev[prev.length - 1].key.id !== sorted[sorted.length - 1].key.id);
            if (changed) {
              if (!initial && sorted.length > prev.length) {
                const newOnes = sorted.slice(prev.length);
                if (newOnes.some((m: Message) => !m.key.fromMe)) playPing();
              }
              return sorted;
            }
            return prev;
          });
        }
      } catch {}
      finally { if (initial) setLoadingMsgs(false); }
    }
    load(true);
    const iv = setInterval(() => load(), 4000);
    return () => clearInterval(iv);
  }, [selInstance, selChat]);

  // ─── Group Members Fetch ───────────────────────────────────────────────────
  const fetchGroupMembers = async (jid: string, instanceName: string) => {
    try {
      setLoadingMembers(true);
      setGroupMembers([]);
      const response = await fetch(`/api/chat/groups/participants?instanceName=${instanceName}&groupJid=${jid}`);
      if (response.ok) {
        const data = await response.json();
        setGroupMembers(data.participants || []);
      }
    } catch (err) {
      console.error('Erro ao buscar membros do grupo:', err);
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    if (showInfo && selChat && selChat.id.endsWith('@g.us')) {
      const instName = selChat.instanceName || selInstance || 'all';
      fetchGroupMembers(selChat.id, instName);
    }
  }, [showInfo, selChat]);

  // ─── Auto-scroll ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (messages.length > prevMsgLen.current) {
      const area = msgAreaRef.current;
      if (area) {
        const near = area.scrollHeight - area.scrollTop - area.clientHeight < 200;
        if (near) msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
    prevMsgLen.current = messages.length;
  }, [messages]);

  // ─── Page Title Badge ──────────────────────────────────────────────────────
  useEffect(() => {
    const total = chats.reduce((s, c) => s + (c.unreadCount || 0), 0);
    document.title = total > 0 ? `(${total}) WaJato — Conversas` : 'WaJato — Conversas';
    return () => { document.title = 'WaJato'; };
  }, [chats]);

  // ─── Click Outside Listeners ───────────────────────────────────────────────
  useEffect(() => {
    const close = () => { setCtxMenu(null); };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('[data-emoji-picker]') && !t.closest('[data-emoji-btn]')) setShowEmoji(false);
      if (!t.closest('[data-quick-replies]') && !t.closest('[data-quick-btn]')) setShowQuickReplies(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  // ─── Direct Chat Open Helper ───────────────────────────────────────────────
  const openDirectChat = (phone: string, name: string) => {
    const jid = phone.includes('@') ? phone : `${phone}@s.whatsapp.net`;
    const numberOnly = jid.split('@')[0];
    const mockChat: Chat = {
      id: jid,
      name: name && !name.includes('@') ? name : `+${numberOnly}`,
      phoneNumber: numberOnly,
      unreadCount: 0,
      conversationTimestamp: Math.floor(Date.now() / 1000),
      lastMessage: '',
      instanceName: selChat?.instanceName || (selInstance !== 'all' ? selInstance : undefined),
    };
    
    setChats(prev => {
      if (prev.some(c => c.id === jid)) return prev;
      return [mockChat, ...prev];
    });
    
    setSelChat(mockChat);
    setShowInfo(false);
  };

  // ─── Send Message ──────────────────────────────────────────────────────────
  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selChat || !newMsg.trim() || sending) return;
    const txt = newMsg, reply = replyTo;
    setNewMsg(''); setReplyTo(null); setSending(true);
    const instName = selChat.instanceName || selInstance || 'all';

    const temp: Message = {
      key: { id: Math.random().toString(), fromMe: true, remoteJid: selChat.id },
      message: { conversation: txt },
      messageTimestamp: Math.floor(Date.now() / 1000),
      status: 'PENDING',
    };
    setMessages(p => [...p, temp]);
    setTimeout(() => msgEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    try {
      await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: instName,
          remoteJid: selChat.id,
          message: txt,
          quotedMessageId: reply?.key.id,
          quotedMessage: reply?.message,
        }),
      });
    } catch (err) {
      console.error('Erro ao enviar mensagem:', err);
    } finally {
      setSending(false);
    }
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ─── Attachment Upload & Send ──────────────────────────────────────────────
  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentFile(file);
    setAttachmentCaption('');
    if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
      const reader = new FileReader();
      reader.onload = () => setAttachmentPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setAttachmentPreview('');
    }
  };

  const handleSendAttachment = async () => {
    if (!attachmentFile || !selChat || uploadingAttachment) return;
    setUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append('file', attachmentFile);
      const res = await fetch('/api/uploads', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.message || 'Erro ao enviar arquivo.');
        return;
      }
      const data = await res.json();
      const mediaUrl = data.publicUrl || data.relativeUrl;
      let mediaType = 'document';
      if (attachmentFile.type.startsWith('image/')) mediaType = 'image';
      else if (attachmentFile.type.startsWith('video/')) mediaType = 'video';
      else if (attachmentFile.type.startsWith('audio/')) mediaType = 'audio';

      const instName = selChat.instanceName || selInstance || 'all';
      await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: instName,
          remoteJid: selChat.id,
          mediaUrl,
          mediaType,
          message: attachmentCaption,
        }),
      });

      setAttachmentFile(null);
      setAttachmentPreview('');
      setAttachmentCaption('');

      // Refresh messages
      const r = await fetch(`/api/chat/messages?instanceName=${instName}&remoteJid=${selChat.id}`);
      if (r.ok) {
        const d = await r.json();
        setMessages(Array.isArray(d) ? d.reverse() : []);
      }
    } catch (err) {
      console.error('Erro ao enviar anexo:', err);
      alert('Erro de conexão ao enviar anexo.');
    } finally {
      setUploadingAttachment(false);
    }
  };

  // ─── Filtered Chats ────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = chats;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(c => (c.name?.toLowerCase().includes(q)) || c.id.includes(q) || (c.phoneNumber && c.phoneNumber.includes(q)));
    }
    if (filter === 'unread') list = list.filter(c => (c.unreadCount || 0) > 0);
    if (filter === 'groups') list = list.filter(c => c.id.endsWith('@g.us'));
    if (filter === 'ai') {
      const now = new Date();
      list = list.filter(c => !c.id.endsWith('@g.us') && (!c.chatbotPausedUntil || new Date(c.chatbotPausedUntil) < now));
    }
    return list;
  }, [chats, search, filter]);

  // ─── Date Labels & Grouping ────────────────────────────────────────────────
  const dateLabel = (ts: number) => {
    const d = new Date(ts * 1000), today = new Date(), yest = new Date();
    yest.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Hoje';
    if (d.toDateString() === yest.toDateString()) return 'Ontem';
    return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const grouped = useMemo(() => {
    const groups: { label: string; msgs: Message[] }[] = [];
    let cur = '';
    messages.forEach(m => {
      const lbl = m.messageTimestamp ? dateLabel(m.messageTimestamp) : '';
      if (lbl !== cur) { cur = lbl; groups.push({ label: lbl, msgs: [m] }); }
      else groups[groups.length - 1].msgs.push(m);
    });
    return groups;
  }, [messages]);

  const fmtTime = (ts?: number) => ts ? new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const fmtDate = (ts?: number) => {
    if (!ts) return '';
    const d = new Date(ts * 1000), t = new Date(), y = new Date();
    y.setDate(t.getDate() - 1);
    if (d.toDateString() === t.toDateString()) return fmtTime(ts);
    if (d.toDateString() === y.toDateString()) return 'Ontem';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  };

  const isGroup = selChat?.id.endsWith('@g.us');
  const mediaUrl = (msg: Message) => {
    const instName = selChat?.instanceName || selInstance || 'all';
    return `/api/chat/media?instanceName=${instName}&messageId=${msg.key.id}&fromMe=${msg.key.fromMe}&remoteJid=${selChat?.id}`;
  };

  const renderTextWithLinks = (text: string) => {
    const urlRegex = /(https?:\/\/[^\s]+)/gi;
    const parts = text.split(urlRegex);
    return parts.map((part, i) => {
      if (part.match(urlRegex)) {
        return (
          <a 
            key={i} 
            href={part} 
            target="_blank" 
            rel="noopener noreferrer" 
            style={{ color: '#53bdeb', textDecoration: 'underline', wordBreak: 'break-all' }}
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        );
      }
      return part;
    });
  };

  const renderContent = (msg: Message) => {
    let messageObj = msg.message;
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

    const txt = messageObj?.conversation || messageObj?.extendedTextMessage?.text || msg.text || '';
    if (txt && !messageObj?.imageMessage && !messageObj?.videoMessage) {
      return (
        <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.45 }}>
          {isViewOnce && <span style={{ color: '#ffb300', fontWeight: 600, marginRight: 5 }}>[Visualização Única]</span>}
          {renderTextWithLinks(txt)}
        </div>
      );
    }

    if (messageObj?.imageMessage) {
      const url = mediaUrl(msg);
      const caption = messageObj.imageMessage.caption;
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {isViewOnce && <div style={{ color: '#ffb300', fontSize: '0.78rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>👁️ Foto de Visualização Única (Salva)</div>}
          <div style={{ position: 'relative', cursor: 'pointer', overflow: 'hidden', borderRadius: 8 }}
               onClick={() => setLightboxMedia({ url, caption, type: 'image' })}>
            <img src={url} alt="Imagem" loading="lazy"
              style={{ borderRadius: 8, maxWidth: '100%', maxHeight: 280, objectFit: 'cover', display: 'block', border: '1px solid rgba(255,255,255,0.05)', transition: 'transform 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.02)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
            />
            <div style={{ position: 'absolute', bottom: 6, right: 6, background: 'rgba(0,0,0,0.65)', borderRadius: 6, padding: '2px 6px', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.65rem', color: 'white', backdropFilter: 'blur(4px)' }}>
              <ExternalLink size={10} /> Ampliar
            </div>
          </div>
          {caption && <div style={{ fontSize: '0.84rem', whiteSpace: 'pre-wrap' }}>{renderTextWithLinks(caption)}</div>}
        </div>
      );
    }

    if (messageObj?.videoMessage) {
      const url = mediaUrl(msg);
      const caption = messageObj.videoMessage.caption;
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {isViewOnce && <div style={{ color: '#ffb300', fontSize: '0.78rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>👁️ Vídeo de Visualização Única (Salvo)</div>}
          <div style={{ position: 'relative', borderRadius: 8, overflow: 'hidden' }}>
            <video src={url} controls preload="metadata" style={{ borderRadius: 8, maxWidth: '100%', maxHeight: 240, background: '#000', display: 'block' }} />
            <button
              type="button"
              onClick={() => setLightboxMedia({ url, caption, type: 'video' })}
              title="Expandir Vídeo"
              style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(0,0,0,0.65)', border: 'none', borderRadius: 6, padding: '4px 7px', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.65rem', backdropFilter: 'blur(4px)' }}
            >
              <ExternalLink size={11} /> Expandir
            </button>
          </div>
          {caption && <div style={{ fontSize: '0.84rem', whiteSpace: 'pre-wrap' }}>{renderTextWithLinks(caption)}</div>}
        </div>
      );
    }

    if (messageObj?.audioMessage) return <AudioPlayer src={mediaUrl(msg)} />;

    if (messageObj?.documentMessage) {
      const url = mediaUrl(msg);
      const name = messageObj.documentMessage.title || messageObj.documentMessage.fileName || 'Documento';
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.06)', padding: '10px 14px', borderRadius: 8, minWidth: 210 }}>
          <FileText size={22} color="#3b82f6" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.84rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
            <div style={{ fontSize: '0.67rem', color: 'rgba(255,255,255,0.45)' }}>{messageObj.documentMessage.mimetype || 'documento'}</div>
          </div>
          <a href={url} download={name} style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', textDecoration: 'none' }}>
            <Download size={12} />
          </a>
        </div>
      );
    }

    if (messageObj?.contactMessage) {
      const contact = messageObj.contactMessage;
      const displayName = contact.displayName || "Contato";
      let phone = '';
      const waidMatch = contact.vcard?.match(/waid=(\d+)/);
      if (waidMatch) {
        phone = '+' + waidMatch[1];
      } else {
        const telMatch = contact.vcard?.match(/TEL;[^:]+:([^\n\r]+)/);
        if (telMatch) {
          phone = telMatch[1].trim();
        }
      }
      const cleanPhone = phone.replace(/\D/g, '');
      return (
        <div 
          onClick={() => cleanPhone && openDirectChat(cleanPhone, displayName)}
          title={cleanPhone ? "Iniciar conversa privada" : undefined}
          style={{ 
            display: 'flex', alignItems: 'center', gap: 10, 
            background: 'rgba(255,255,255,0.06)', padding: '10px 14px', 
            borderRadius: 8, minWidth: 210, cursor: cleanPhone ? 'pointer' : 'default',
            transition: 'background 0.15s'
          }}
          onMouseEnter={e => cleanPhone && (e.currentTarget.style.background = 'rgba(59, 130, 246,0.1)')}
          onMouseLeave={e => cleanPhone && (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}
        >
          <User size={22} color="#3b82f6" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.84rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</div>
            {phone && <div style={{ fontSize: '0.67rem', color: 'rgba(255,255,255,0.45)' }}>{phone}</div>}
          </div>
          {cleanPhone && (
            <div
              style={{
                background: 'rgba(255,255,255,0.08)',
                width: 26, height: 26, borderRadius: '50%', display: 'flex',
                alignItems: 'center', justifyContent: 'center', color: 'white'
              }}
            >
              <MessageSquare size={13} />
            </div>
          )}
        </div>
      );
    }

    if (messageObj?.contactsArrayMessage) {
      const contacts = messageObj.contactsArrayMessage.contacts || [];
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, background: 'rgba(255,255,255,0.06)', padding: '10px 14px', borderRadius: 8, minWidth: 210 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 6 }}>
            <Users size={18} color="#3b82f6" />
            <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{contacts.length} Contatos</span>
          </div>
          {contacts.map((c: any, ci: number) => {
            let phone = '';
            const waidMatch = c.vcard?.match(/waid=(\d+)/);
            if (waidMatch) phone = '+' + waidMatch[1];
            return (
              <div key={ci} style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>{c.displayName || 'Contato'}</span>
                {phone && <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.45)' }}>{phone}</span>}
              </div>
            );
          })}
        </div>
      );
    }

    if (messageObj?.stickerMessage) return <img src={mediaUrl(msg)} alt="Sticker" style={{ width: 110, height: 110, objectFit: 'contain' }} />;
    return <div style={{ color: 'rgba(255,255,255,0.32)', fontStyle: 'italic', fontSize: '0.78rem' }}>[Tipo não suportado]</div>;
  };

  // ─── CRM Contact Data Loading ──────────────────────────────────────────────
  const loadChatCrmData = async (chat: Chat) => {
    const raw = chat.phoneNumber || (chat.id && !chat.id.endsWith('@g.us') ? chat.id.split('@')[0] : '');
    const clean = raw.replace(/\D/g, '');
    if (!clean || chat.id.endsWith('@g.us')) {
      setCrmData(null);
      return;
    }
    setLoadingCrm(true);
    try {
      const res = await fetch(`/api/contacts?search=${clean}`);
      if (res.ok) {
        const data = await res.json();
        const found = data.contacts?.find((c: any) => {
          const cp = c.phone.replace(/\D/g, '');
          return cp === clean || cp.endsWith(clean) || clean.endsWith(cp);
        });
        if (found) {
          setCrmData({
            id: found.id,
            stageId: found.stageId || null,
            value: found.value || 0,
            notes: found.notes || '',
            tags: found.tags || [],
            optOut: found.optOut || false,
            chatbotPausedUntil: found.chatbotPausedUntil || null,
          });
          setNotesDraft(found.notes || '');
          setValueDraft(found.value ?? '');
        } else {
          setCrmData({
            stageId: null,
            value: 0,
            notes: '',
            tags: [],
            optOut: false,
            chatbotPausedUntil: null,
          });
          setNotesDraft('');
          setValueDraft('');
        }
      }
    } catch (err) {
      console.error('Erro ao buscar dados do CRM:', err);
    } finally {
      setLoadingCrm(false);
    }
  };

  const showToast = (msg: string) => {
    setCrmToast(msg);
    setTimeout(() => setCrmToast(''), 3000);
  };

  const handleUpdateCrmStage = async (newStageId: string | null) => {
    if (!selChat) return;
    const raw = selChat.phoneNumber || selChat.id.split('@')[0];
    const clean = raw.replace(/\D/g, '');
    setSavingCrm(true);

    try {
      const res = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: crmData?.id ? 'UPDATE_CONTACT' : 'QUICK_ADD_LEAD',
          contactId: crmData?.id,
          phone: clean,
          name: selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          stageId: newStageId,
          value: valueDraft === '' ? 0 : Number(valueDraft),
          tags: crmData?.tags || [],
          notes: notesDraft || null,
        }),
      });

      if (res.ok) {
        const d = await res.json();
        setCrmData(prev => ({
          ...(prev || {}),
          id: d.contact?.id || prev?.id,
          stageId: newStageId,
        }));
        showToast('Estágio atualizado no CRM!');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCrm(false);
    }
  };

  const handleSaveCrmValue = async () => {
    if (!selChat) return;
    const raw = selChat.phoneNumber || selChat.id.split('@')[0];
    const clean = raw.replace(/\D/g, '');
    setSavingCrm(true);

    try {
      const res = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: crmData?.id ? 'UPDATE_CONTACT' : 'QUICK_ADD_LEAD',
          contactId: crmData?.id,
          phone: clean,
          name: selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          stageId: crmData?.stageId || null,
          value: valueDraft === '' ? 0 : Number(valueDraft),
          tags: crmData?.tags || [],
          notes: notesDraft || null,
        }),
      });

      if (res.ok) {
        const d = await res.json();
        setCrmData(prev => ({
          ...(prev || {}),
          id: d.contact?.id || prev?.id,
          value: valueDraft === '' ? 0 : Number(valueDraft),
        }));
        showToast('Valor de oportunidade salvo!');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCrm(false);
    }
  };

  const handleSaveCrmNotes = async () => {
    if (!selChat) return;
    const raw = selChat.phoneNumber || selChat.id.split('@')[0];
    const clean = raw.replace(/\D/g, '');
    setSavingCrm(true);

    try {
      const res = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: crmData?.id ? 'UPDATE_CONTACT' : 'QUICK_ADD_LEAD',
          contactId: crmData?.id,
          phone: clean,
          name: selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          stageId: crmData?.stageId || null,
          value: valueDraft === '' ? 0 : Number(valueDraft),
          tags: crmData?.tags || [],
          notes: notesDraft,
        }),
      });

      if (res.ok) {
        const d = await res.json();
        setCrmData(prev => ({
          ...(prev || {}),
          id: d.contact?.id || prev?.id,
          notes: notesDraft,
        }));
        showToast('Anotação interna salva!');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCrm(false);
    }
  };

  const handleAddCrmTag = async () => {
    if (!newTagInput.trim() || !selChat) return;
    const t = newTagInput.trim();
    const curTags = crmData?.tags || [];
    if (curTags.includes(t)) {
      setNewTagInput('');
      return;
    }
    const nextTags = [...curTags, t];
    setNewTagInput('');
    setSavingCrm(true);

    const raw = selChat.phoneNumber || selChat.id.split('@')[0];
    const clean = raw.replace(/\D/g, '');

    try {
      const res = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: crmData?.id ? 'UPDATE_CONTACT' : 'QUICK_ADD_LEAD',
          contactId: crmData?.id,
          phone: clean,
          name: selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          stageId: crmData?.stageId || null,
          value: valueDraft === '' ? 0 : Number(valueDraft),
          tags: nextTags,
          notes: notesDraft || null,
        }),
      });

      if (res.ok) {
        const d = await res.json();
        setCrmData(prev => ({
          ...(prev || {}),
          id: d.contact?.id || prev?.id,
          tags: nextTags,
        }));
        showToast('Tag adicionada!');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCrm(false);
    }
  };

  const handleRemoveCrmTag = async (tagToRemove: string) => {
    if (!selChat) return;
    const curTags = crmData?.tags || [];
    const nextTags = curTags.filter(t => t !== tagToRemove);
    setSavingCrm(true);

    const raw = selChat.phoneNumber || selChat.id.split('@')[0];
    const clean = raw.replace(/\D/g, '');

    try {
      const res = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: crmData?.id ? 'UPDATE_CONTACT' : 'QUICK_ADD_LEAD',
          contactId: crmData?.id,
          phone: clean,
          name: selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          stageId: crmData?.stageId || null,
          value: valueDraft === '' ? 0 : Number(valueDraft),
          tags: nextTags,
          notes: notesDraft || null,
        }),
      });

      if (res.ok) {
        const d = await res.json();
        setCrmData(prev => ({
          ...(prev || {}),
          id: d.contact?.id || prev?.id,
          tags: nextTags,
        }));
        showToast('Tag removida!');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCrm(false);
    }
  };

  const handleToggleOptOut = async () => {
    if (!selChat) return;
    const nextVal = !crmData?.optOut;
    const raw = selChat.phoneNumber || selChat.id.split('@')[0];
    const clean = raw.replace(/\D/g, '');

    try {
      await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: clean,
          name: selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          optOut: nextVal,
        }),
      });
      setCrmData(prev => prev ? { ...prev, optOut: nextVal } : null);
      showToast(nextVal ? 'Lead marcado com Opt-Out' : 'Opt-out desativado');
    } catch (err) {
      console.error(err);
    }
  };

  const handlePauseChatbot = async (durationMinutes: number | null) => {
    if (!selChat) return;
    const raw = selChat.phoneNumber || selChat.id.split('@')[0];
    const clean = raw.replace(/\D/g, '');
    let pausedUntil: string | null = null;
    if (durationMinutes !== null) {
      const d = new Date();
      d.setMinutes(d.getMinutes() + durationMinutes);
      pausedUntil = d.toISOString();
    }
    setSavingCrm(true);

    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: clean,
          name: selChat.name && !selChat.name.includes('@') ? selChat.name : null,
          chatbotPausedUntil: pausedUntil,
        }),
      });
      if (res.ok) {
        setCrmData(prev => prev ? { ...prev, chatbotPausedUntil: pausedUntil } : null);
        showToast(pausedUntil ? `IA pausada por ${durationMinutes} minutos` : 'IA reativada com sucesso!');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCrm(false);
    }
  };

  const openChat = (chat: Chat) => {
    setSelChat(chat);
    setShowInfo(false);
    setReplyTo(null);
    setShowEmoji(false);
    setShowQuickReplies(false);
    loadChatCrmData(chat);
  };

  const copy = (text: string) => navigator.clipboard.writeText(text).catch(console.error);

  // Status Modal helpers
  const fetchStatuses = async () => {
    const inst = selInstance !== 'all' ? selInstance : (instances[0]?.name || '');
    if (!inst) return;
    try {
      setLoadingStatuses(true);
      const res = await fetch(`/api/chat/status?instanceName=${inst}`);
      if (res.ok) {
        const data = await res.json();
        setStatusesList(data);
      }
    } catch (err) {
      console.error('Erro ao buscar statuses:', err);
    } finally {
      setLoadingStatuses(false);
    }
  };

  useEffect(() => {
    if (showStatusModal) {
      fetchStatuses();
      setSelectedContactJid(null);
      setCurrentStoryIndex(0);
    }
  }, [showStatusModal, selInstance]);

  const handleStatusFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxBytes = 16 * 1024 * 1024;
    if (file.size > maxBytes) {
      alert('O arquivo deve ter no máximo 16MB.');
      return;
    }
    setSelectedStatusFile(file);
    setStatusUploadError('');
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setUploadedMediaPreview(reader.result);
      }
    };
    reader.onerror = () => {
      setStatusUploadError('Erro ao ler o arquivo.');
    };
    reader.readAsDataURL(file);
  };

  // Contact Edit Modal helpers
  const fetchContactGroups = async () => {
    try {
      const response = await fetch('/api/contacts/groups');
      if (response.ok) {
        const data = await response.json();
        setContactGroups(data.groups || []);
      }
    } catch (err) {
      console.error('Erro ao buscar grupos de contatos:', err);
    }
  };

  const loadDbContact = async (phone: string) => {
    try {
      const cleanPhone = phone.replace(/\D/g, '');
      const response = await fetch(`/api/contacts?search=${cleanPhone}`);
      if (response.ok) {
        const data = await response.json();
        const found = data.contacts?.find((c: any) => c.phone.replace(/\D/g, '') === cleanPhone);
        if (found) {
          setEditingContact({
            phone: found.phone,
            name: found.name || '',
            tags: found.tags ? found.tags.join(', ') : '',
            groupId: found.groupId || '',
          });
        }
      }
    } catch (err) {
      console.error('Erro ao carregar detalhes do contato:', err);
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingContact(true);
    try {
      const tagsArray = editingContact.tags
        ? editingContact.tags.split(',').map((t) => t.trim()).filter((t) => t !== '')
        : [];

      const response = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editingContact.name,
          phone: editingContact.phone,
          tags: tagsArray,
          groupId: editingContact.groupId || null,
        }),
      });

      if (response.ok) {
        setShowEditContactModal(false);
        if (selChat) {
          setSelChat({
            ...selChat,
            name: editingContact.name || selChat.name,
          });
        }
        const r = await fetch(`/api/chat/chats?instanceName=${selInstance || 'all'}`);
        if (r.ok) {
          const d = await r.json();
          setChats(d);
        }
      } else {
        const data = await response.json();
        alert(data.message || 'Erro ao salvar contato.');
      }
    } catch (err) {
      console.error(err);
      alert('Erro de conexão ao salvar contato.');
    } finally {
      setSavingContact(false);
    }
  };

  const openEditContactModal = (phone: string, name: string) => {
    setEditingContact({
      phone,
      name,
      tags: '',
      groupId: '',
    });
    fetchContactGroups();
    loadDbContact(phone);
    setShowEditContactModal(true);
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <AppLayout title="Conversas Chat" hideTitle hideStatusBadge>
      <style>{`
        @keyframes wa-pulse { 0%,100%{opacity:1}50%{opacity:0.35} }
        @keyframes wa-slideRight { from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1} }
        @keyframes wa-fadeUp { from{transform:translateY(6px);opacity:0}to{transform:translateY(0);opacity:1} }
        @keyframes wa-spin { to{transform:rotate(360deg)} }
        .animate-spin { animation: wa-spin 1s linear infinite; }
        .wa-chat-item:hover { background: #1f2d35 !important; }
        .wa-hover-btns { opacity:0; transition:opacity 0.15s; pointer-events:none; }
        .wa-bubble-row:hover .wa-hover-btns { opacity:1; pointer-events:all; }
        .wa-filter-tab { border:none;background:none;cursor:pointer;transition:color 0.15s,border-color 0.15s; }
        .wa-filter-tab:hover { color:#e2e8f0 !important; }
        textarea { resize:none; scrollbar-width:none; }
        textarea::-webkit-scrollbar { display:none; }
        .wa-ctx-item:hover { background:rgba(255,255,255,0.07) !important; }
        .chat-override { margin:-2rem; }
        .chat-main-pane { position: relative; }
        /* Mobile: uma coluna por vez (lista OU conversa), altura sem ficar atrás da barra inferior */
        @media (max-width: 768px) {
          /* Trava anti-deslize lateral: nada na tela de chat pode empurrar a página pro lado */
          body:has(.chat-override) { overflow-x: clip; }
          .chat-override { margin: -1.25rem; grid-template-columns: minmax(0, 1fr) !important; overflow-x: clip !important; height: calc(100dvh - var(--header-height) - var(--bottomnav-height, 60px) - env(safe-area-inset-bottom)) !important; }
          .chat-list-pane, .chat-main-pane { min-width: 0; }
          /* Barra do contato: menos respiro lateral, sem apertar avatar/nome/botões */
          .wa-chat-header { padding: 0.5rem 0.6rem !important; }
          /* Composer: sempre inteiro acima da navegação inferior, campo encolhe sem estourar */
          .wa-composer { flex-shrink: 0; padding: 0.5rem 0.6rem calc(0.5rem + env(safe-area-inset-bottom)) !important; gap: 0.45rem !important; }
          .wa-composer textarea { min-width: 0; }
          .wa-quick-label { display: none; }
          .chat-override .chat-main-pane { display: none !important; }
          .chat-override.has-chat .chat-main-pane { display: flex !important; }
          .chat-override.has-chat .chat-list-pane { display: none !important; }
          .chat-info-drawer { position: absolute !important; right: 0; top: 0; bottom: 0; width: min(350px, 92vw) !important; z-index: 40; box-shadow: -12px 0 32px rgba(0,0,0,0.45); }
          .wa-status-modal { width: 95vw !important; height: auto !important; max-height: 92dvh; overflow-y: auto !important; grid-template-columns: 1fr !important; }
          /* Conversa mobile padrão WhatsApp: bolhas compactas empilhadas, largura do conteúdo */
          .wa-messages { padding: 0.55rem 0.6rem !important; }
          .wa-bubble-wrap { max-width: 85% !important; }
          .wa-bubble { padding: 0.34rem 0.55rem 0.3rem !important; box-shadow: 0 1px 2px rgba(0,0,0,0.4) !important; }
          .wa-bubble-row .wa-hover-btns { display: none !important; }
        }
      `}</style>

      {/* Hidden file input for media attachments */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelected}
        style={{ display: 'none' }}
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.xls,.xlsx"
      />

      <div className={`chat-override${selChat ? ' has-chat' : ''}`} style={{ display: 'grid', gridTemplateColumns: sidebarCollapsed ? '0px 1fr' : '370px 1fr', height: 'calc(100vh - var(--header-height) - 1px)', overflow: 'hidden', background: C.bg, transition: 'grid-template-columns 0.3s ease' }}>

        {/* ════ SIDEBAR ════ */}
        <div className="chat-list-pane" style={{ display: 'flex', flexDirection: 'column', height: '100%', background: C.sidebar, borderRight: '1px solid rgba(255,255,255,0.06)', overflow: 'hidden', opacity: sidebarCollapsed ? 0 : 1, transition: 'opacity 0.2s ease', pointerEvents: sidebarCollapsed ? 'none' : 'auto' }}>

          {/* Instance Header & Status trigger */}
          <div style={{ padding: '0.75rem 1rem 0.5rem', borderBottom: '1px solid rgba(255,255,255,0.04)', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
              <div style={{ fontSize: '0.62rem', color: 'rgba(255,255,255,0.4)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.2, display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: C.green }} />
                Central Multichip
              </div>
              <button 
                type="button"
                onClick={() => setShowStatusModal(true)}
                title="Status / Stories"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.45)', display: 'flex', alignItems: 'center', gap: 4 }}
              >
                <CircleDot size={14} style={{ color: C.green }} />
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: C.green }}>Status</span>
              </button>
            </div>

            {loadingInstances ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'rgba(255,255,255,0.35)', fontSize: '0.78rem', padding: '0.3rem 0' }}>
                <Loader2 size={13} className="animate-spin" /> Carregando conexões...
              </div>
            ) : instances.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#ef4444', fontSize: '0.78rem', padding: '0.3rem 0' }}>
                <AlertCircle size={13} /> Nenhum chip conectado
              </div>
            ) : (
              /* Multi-chip horizontal pill selector */
              <div style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', padding: '2px 0 6px' }}>
                {instances.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelInstance('all')}
                    style={{
                      padding: '4px 10px', borderRadius: 20, fontSize: '0.72rem', fontWeight: 600,
                      border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                      background: selInstance === 'all' ? C.green : 'rgba(255,255,255,0.06)',
                      color: selInstance === 'all' ? '#101114' : 'rgba(255,255,255,0.7)',
                      display: 'flex', alignItems: 'center', gap: 4, transition: 'all 0.15s ease'
                    }}
                  >
                    🌐 Todas ({instances.length})
                  </button>
                )}
                {instances.map(i => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => setSelInstance(i.name)}
                    style={{
                      padding: '4px 10px', borderRadius: 20, fontSize: '0.72rem', fontWeight: 600,
                      border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                      background: selInstance === i.name ? C.green : 'rgba(255,255,255,0.06)',
                      color: selInstance === i.name ? '#101114' : 'rgba(255,255,255,0.7)',
                      display: 'flex', alignItems: 'center', gap: 5, transition: 'all 0.15s ease'
                    }}
                  >
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: selInstance === i.name ? '#101114' : '#22c55e' }} />
                    {i.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search bar */}
          <div style={{ padding: '0.5rem 0.85rem 0.35rem', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: C.input, padding: '0.42rem 0.75rem', borderRadius: 999, boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.55), inset 0 -1px 0 rgba(255,255,255,0.04)' }}>
              <Search size={14} color="rgba(255,255,255,0.35)" />
              <input type="text" placeholder="Pesquisar conversa ou número..." value={search} onChange={e => setSearch(e.target.value)}
                style={{ background: 'none', border: 'none', color: 'white', outline: 'none', fontSize: '0.8rem', width: '100%' }} />
              {search && <button type="button" onClick={() => setSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.35)', padding: 0 }}><X size={13} /></button>}
            </div>
          </div>

          {/* Triage Tabs */}
          <div style={{ display: 'flex', padding: '0 0.85rem 0.25rem', flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
            {[
              { id: 'all', label: 'Todas' },
              { id: 'unread', label: 'Não lidas', count: chats.filter(c => (c.unreadCount || 0) > 0).length },
              { id: 'groups', label: 'Grupos' },
              { id: 'ai', label: 'IA Ativa' }
            ].map(tab => (
              <button key={tab.id} className="wa-filter-tab" onClick={() => setFilter(tab.id as any)}
                style={{
                  flex: 1, padding: '0.45rem 0', fontSize: '0.72rem', fontWeight: 600,
                  color: filter === tab.id ? C.green : 'rgba(255,255,255,0.4)',
                  borderBottom: filter === tab.id ? `2px solid ${C.green}` : '2px solid transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4
                }}>
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span style={{
                    background: filter === tab.id ? C.green : 'rgba(59, 130, 246,0.2)',
                    color: filter === tab.id ? '#101114' : C.green,
                    fontSize: '0.58rem', fontWeight: 800, padding: '0 5px', borderRadius: 8, minWidth: 14
                  }}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Count bar */}
          <div style={{ padding: '0.35rem 1rem 0.25rem', flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.35)' }}>
              {filtered.length} conversa{filtered.length !== 1 ? 's' : ''}
              {selInstance === 'all' && ' (multichip)'}
            </span>
            {loadingChats && <Loader2 size={11} className="animate-spin" color="rgba(255,255,255,0.3)" />}
          </div>

          {/* Chats list */}
          <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
            {loadingChats && chats.length === 0 ? <Skeleton /> : filtered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '4rem 1.5rem', color: 'rgba(255,255,255,0.25)', fontSize: '0.8rem', lineHeight: 1.5 }}>
                <MessageSquare size={32} style={{ margin: '0 auto 0.75rem', opacity: 0.3 }} />
                Nenhuma conversa encontrada neste filtro.
              </div>
            ) : (
              filtered.map(chat => {
                const sel = selChat?.id === chat.id && (selInstance !== 'all' || selChat?.instanceName === chat.instanceName);
                const displayNum = chat.phoneNumber ? `+${chat.phoneNumber}` : chat.id.split('@')[0];
                const name = chat.name && !chat.name.includes('@') ? chat.name : displayNum;
                const unread = (chat.unreadCount || 0) > 0;
                return (
                  <div key={`${chat.instanceName || selInstance}:${chat.id}`} className="wa-chat-item"
                    onClick={() => openChat(chat)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem',
                      cursor: 'pointer', background: sel ? '#26282D' : 'transparent',
                      borderBottom: '1px solid rgba(255,255,255,0.02)', transition: 'background 0.12s'
                    }}>
                    <Avatar name={name} src={chat.profilePicUrl} size={44} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'white', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, marginRight: 6, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                          {selInstance === 'all' && chat.instanceName && (
                            <span style={{ fontSize: '0.6rem', padding: '1px 5px', background: 'rgba(59, 130, 246,0.12)', color: '#3b82f6', borderRadius: '4px', fontWeight: 600, flexShrink: 0 }}>
                              {chat.instanceName}
                            </span>
                          )}
                        </div>
                        {chat.conversationTimestamp && <span style={{ fontSize: '0.63rem', color: unread ? C.green : 'rgba(255,255,255,0.32)', whiteSpace: 'nowrap', fontWeight: unread ? 600 : 400 }}>{fmtDate(chat.conversationTimestamp)}</span>}
                      </div>
                      
                      {/* CRM Stage Pill */}
                      {chat.stage && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                          <span style={{
                            fontSize: '0.62rem', padding: '1px 6px', borderRadius: 4, fontWeight: 700,
                            background: chat.stage.color ? `${chat.stage.color}22` : 'rgba(59,130,246,0.15)',
                            color: chat.stage.color || '#60a5fa', border: `1px solid ${chat.stage.color ? `${chat.stage.color}44` : 'rgba(59,130,246,0.3)'}`
                          }}>
                            ● {chat.stage.name}
                          </span>
                          {chat.value ? (
                            <span style={{ fontSize: '0.62rem', color: '#3b82f6', fontWeight: 700 }}>
                              R$ {chat.value.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
                            </span>
                          ) : null}
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.38)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, marginRight: 6 }}>
                          {chat.lastMessage || 'Mídia ou anexo'}
                        </div>
                        {unread && (
                          <span style={{ background: C.green, color: '#101114', fontSize: '0.65rem', fontWeight: 800, padding: '1px 7px', borderRadius: 10, minWidth: 18, textAlign: 'center', flexShrink: 0, boxShadow: '0 0 8px rgba(59, 130, 246,0.4)' }}>
                            {chat.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ════ CHAT PANEL ════ */}
        <div className="chat-main-pane" style={{ display: 'flex', height: '100%', minWidth: 0, overflow: 'hidden' }}>
          {/* Main Chat Column */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0, overflow: 'hidden', position: 'relative' }}>
            {selChat ? (
              <>
                {/* Header */}
                <div className="wa-chat-header" style={{ padding: '0.55rem 1.2rem', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: C.panel, flexShrink: 0 }}>
                  {/* Toggle Sidebar Button */}
                  <button
                    type="button"
                    onClick={() => {
                      // No celular o botão vira "voltar pra lista" (uma coluna por vez)
                      if (typeof window !== 'undefined' && window.innerWidth <= 768) setSelChat(null);
                      else setSidebarCollapsed(!sidebarCollapsed);
                    }}
                    title={sidebarCollapsed ? "Abrir lista de conversas" : "Fechar lista de conversas"}
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 6,
                      padding: '6px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'rgba(255,255,255,0.7)',
                      transition: 'all 0.15s',
                      marginRight: '0.75rem'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = 'rgba(59, 130, 246,0.1)';
                      e.currentTarget.style.color = C.green;
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                      e.currentTarget.style.color = 'rgba(255,255,255,0.7)';
                    }}
                  >
                    <MessageSquare size={16} />
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', flex: 1, minWidth: 0 }} onClick={() => setShowInfo(v => !v)}>
                    <Avatar 
                      name={selChat.name && !selChat.name.includes('@') ? selChat.name : (selChat.phoneNumber ? `+${selChat.phoneNumber}` : selChat.id.split('@')[0])} 
                      src={selChat.profilePicUrl}
                      size={38} 
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <h3 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 600, color: 'white', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {selChat.name && !selChat.name.includes('@') ? selChat.name : (selChat.phoneNumber ? `+${selChat.phoneNumber}` : selChat.id.split('@')[0])}
                        </h3>
                        {selChat.instanceName && (
                          <span style={{ fontSize: '0.62rem', padding: '1px 5px', background: 'rgba(59, 130, 246,0.12)', color: C.green, borderRadius: 4, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>
                            {selChat.instanceName}
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.64rem', color: 'rgba(255,255,255,0.35)' }}>
                        <span>{isGroup ? `Grupo • ${groupMembers.length ? `${groupMembers.length} membros` : 'toque para detalhes'}` : `${selChat.phoneNumber ? `+${selChat.phoneNumber}` : selChat.id.split('@')[0]}`}</span>
                        {crmData?.stageId && crmStages.find(s => s.id === crmData.stageId) && (
                          <span style={{ color: crmStages.find(s => s.id === crmData.stageId)?.color || '#60a5fa', fontWeight: 600 }}>
                            • {crmStages.find(s => s.id === crmData.stageId)?.name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions right */}
                  <div style={{ display: 'flex', gap: '0.6rem', color: 'rgba(255,255,255,0.48)', flexShrink: 0, alignItems: 'center' }}>
                    <button
                      type="button"
                      title="Abrir no Kanban Comercial"
                      onClick={() => {
                        const num = selChat.phoneNumber || selChat.id.split('@')[0];
                        router.push(`/crm?search=${num.replace(/\D/g, '')}`);
                      }}
                      style={{
                        background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: 6, padding: '4px 8px', color: '#60a5fa', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', fontWeight: 600
                      }}
                    >
                      <Columns size={13} /> Kanban
                    </button>
                    <button
                      type="button"
                      title="Painel CRM & Detalhes"
                      onClick={e => { e.stopPropagation(); setShowInfo(v => !v); }}
                      style={{
                        background: showInfo ? 'rgba(59, 130, 246,0.15)' : 'rgba(255,255,255,0.05)',
                        border: showInfo ? '1px solid rgba(59, 130, 246,0.3)' : '1px solid rgba(255,255,255,0.08)',
                        borderRadius: 6, padding: '4px 8px', color: showInfo ? C.green : 'rgba(255,255,255,0.7)',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', fontWeight: 600
                      }}
                    >
                      <Info size={13} /> CRM
                    </button>
                  </div>
                </div>

                {/* Messages Area */}
                <div ref={msgAreaRef} className="wa-messages"
                  onScroll={() => {
                    const a = msgAreaRef.current;
                    if (a) setShowScrollBtn(a.scrollHeight - a.scrollTop - a.clientHeight > 180);
                  }}
                  onClick={() => setCtxMenu(null)}
                  style={{
                    flex: 1, overflowY: 'auto', padding: '0.85rem 1.25rem',
                    display: 'flex', flexDirection: 'column', gap: '1px', minHeight: 0,
                    backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.022) 1px, transparent 1px)',
                    backgroundSize: '22px 22px', backgroundColor: C.bg,
                  }}>

                  {loadingMsgs && messages.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 10, color: 'rgba(255,255,255,0.28)' }}>
                      <Loader2 className="animate-spin" size={26} style={{ color: C.green }} />
                      <span style={{ fontSize: '0.8rem' }}>Carregando histórico de mensagens...</span>
                    </div>
                  ) : messages.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'rgba(255,255,255,0.25)', gap: 8 }}>
                      <MessageSquare size={32} />
                      <span style={{ fontSize: '0.82rem' }}>Sem mensagens anteriores. Envie uma mensagem para iniciar o atendimento!</span>
                    </div>
                  ) : (
                    grouped.map((group, gi) => (
                      <div key={gi}>
                        {group.label && <DateSep label={group.label} />}
                        {group.msgs.map((msg, mi) => {
                          const fromMe = msg.key.fromMe;
                          const prev = mi > 0 ? group.msgs[mi - 1] : null;
                          const next = mi < group.msgs.length - 1 ? group.msgs[mi + 1] : null;
                          const samePrev = prev?.key.fromMe === fromMe;
                          const sameNext = next?.key.fromMe === fromMe;
                          const id = msg.key.id || `${gi}-${mi}`;

                          const br = fromMe
                            ? `${samePrev ? 4 : 8}px ${samePrev ? 4 : 0}px ${sameNext ? 4 : 8}px ${sameNext ? 4 : 8}px`
                            : `${samePrev ? 4 : 0}px ${samePrev ? 4 : 8}px ${sameNext ? 4 : 8}px ${sameNext ? 4 : 8}px`;

                          return (
                            <div key={id} className="wa-bubble-row"
                              style={{ display: 'flex', flexDirection: 'column', alignItems: fromMe ? 'flex-end' : 'flex-start', width: '100%', marginBottom: sameNext ? 2 : 6 }}
                              onMouseEnter={() => setHoverMsg(id)}
                              onMouseLeave={() => setHoverMsg(null)}
                              onContextMenu={e => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY, msg }); }}>

                              {isGroup && !fromMe && !samePrev && (
                                <span 
                                  onClick={() => openDirectChat(msg.key.participant || msg.participant || '', msg.pushName || '')}
                                  title="Conversar no privado"
                                  style={{ 
                                    fontSize: '0.63rem', 
                                    color: avatarColor(msg.pushName || (msg.key.participant || msg.participant || '')?.split('@')[0] || 'Desconhecido'), 
                                    marginLeft: 34, 
                                    marginBottom: 2, 
                                    fontWeight: 600, 
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px'
                                  }}
                                  onMouseEnter={e => e.currentTarget.style.textDecoration = 'underline'}
                                  onMouseLeave={e => e.currentTarget.style.textDecoration = 'none'}
                                >
                                  {msg.pushName || (msg.key.participant || msg.participant || '')?.split('@')[0] || 'Desconhecido'}
                                  <span style={{ fontSize: '0.55rem', opacity: 0.5, fontWeight: 400 }}>(chamar privado)</span>
                                </span>
                              )}

                              <div className="wa-bubble-wrap" style={{ display: 'flex', alignItems: 'flex-end', gap: 5, flexDirection: fromMe ? 'row-reverse' : 'row', maxWidth: '67%' }}>
                                {/* Group avatar */}
                                {isGroup && !fromMe && !sameNext && (
                                  <div 
                                    onClick={() => openDirectChat(msg.key.participant || msg.participant || '', msg.pushName || '')}
                                    title="Conversar no privado"
                                    style={{ cursor: 'pointer' }}
                                  >
                                    <Avatar name={msg.pushName || (msg.key.participant || msg.participant || '')?.split('@')[0] || 'Desconhecido'} size={24} />
                                  </div>
                                )}
                                {isGroup && !fromMe && sameNext && <div style={{ width: 24, flexShrink: 0 }} />}

                                {/* Bubble */}
                                <div className="wa-bubble" style={{ padding: '0.45rem 0.72rem', borderRadius: br, background: fromMe ? C.myBubble : C.theirBubble, color: 'white', fontSize: '0.85rem', lineHeight: 1.45, boxShadow: fromMe ? '0 2px 6px rgba(37,99,235,0.35)' : '3px 3px 4px rgba(0,0,0,0.55), -2px -2px 4px rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.02)' }}>
                                  <div style={{ marginBottom: 1 }}>{renderContent(msg)}</div>
                                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4, fontSize: '0.58rem', color: fromMe ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.35)' }}>
                                    <span>{fmtTime(msg.messageTimestamp)}</span>
                                    {fromMe && renderMessageStatus(msg)}
                                  </div>
                                </div>

                                {/* Hover actions */}
                                <div className="wa-hover-btns" style={{ display: 'flex', gap: 3, alignItems: 'center', flexShrink: 0 }}>
                                  <button type="button" title="Responder" onClick={() => { setReplyTo(msg); inputRef.current?.focus(); }}
                                    style={{ width: 26, height: 26, borderRadius: '50%', border: 'none', background: 'rgba(32,44,51,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'rgba(255,255,255,0.65)', backdropFilter: 'blur(4px)' }}>
                                    <Reply size={12} />
                                  </button>
                                  {getMsgText(msg) && (
                                    <button type="button" title="Copiar texto" onClick={() => copy(getMsgText(msg))}
                                      style={{ width: 26, height: 26, borderRadius: '50%', border: 'none', background: 'rgba(32,44,51,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'rgba(255,255,255,0.65)', backdropFilter: 'blur(4px)' }}>
                                      <Copy size={12} />
                                    </button>
                                  )}
                                  <button type="button" title="Mais opções" onClick={e => { e.stopPropagation(); setCtxMenu({ x: e.clientX, y: e.clientY, msg }); }}
                                    style={{ width: 26, height: 26, borderRadius: '50%', border: 'none', background: 'rgba(32,44,51,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'rgba(255,255,255,0.65)', backdropFilter: 'blur(4px)' }}>
                                    <MoreVertical size={12} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))
                  )}
                  <div ref={msgEndRef} />
                </div>

                {/* Scroll to bottom button */}
                {showScrollBtn && (
                  <button type="button" onClick={() => msgEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
                    style={{ position: 'absolute', bottom: replyTo ? 135 : 80, right: 20, width: 38, height: 38, borderRadius: '50%', border: 'none', background: '#26282D', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 10px rgba(0,0,0,0.45)', zIndex: 10, transition: 'transform 0.15s' }}>
                    <ChevronDown size={18} />
                  </button>
                )}

                {/* Reply preview bar */}
                {replyTo && (
                  <div style={{ background: '#1d2b33', borderTop: '1px solid rgba(255,255,255,0.05)', padding: '0.55rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0, animation: 'wa-fadeUp 0.15s ease' }}>
                    <div style={{ flex: 1, borderLeft: `3px solid ${C.green}`, paddingLeft: '0.6rem', minWidth: 0 }}>
                      <div style={{ fontSize: '0.68rem', color: C.green, fontWeight: 700, marginBottom: 2 }}>
                        {replyTo.key.fromMe ? 'Você' : (replyTo.pushName || 'Contato')}
                      </div>
                      <div style={{ fontSize: '0.77rem', color: 'rgba(255,255,255,0.45)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {getMsgText(replyTo) || '[Mídia]'}
                      </div>
                    </div>
                    <button type="button" onClick={() => setReplyTo(null)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.35)', cursor: 'pointer', padding: 2 }}>
                      <X size={15} />
                    </button>
                  </div>
                )}

                {/* Input Bar */}
                <div style={{ background: C.panel, borderTop: '1px solid rgba(255,255,255,0.02)', flexShrink: 0, position: 'relative' }}>
                  {/* Emoji picker */}
                  {showEmoji && (
                    <div data-emoji-picker style={{ position: 'absolute', bottom: '100%', left: '0.75rem', background: '#26282D', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 14, padding: '0.75rem', width: 310, maxHeight: 250, overflowY: 'auto', boxShadow: '0 10px 28px rgba(0,0,0,0.55)', zIndex: 30, animation: 'wa-fadeUp 0.15s ease' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9,1fr)', gap: 3 }}>
                        {EMOJIS.map((em, i) => (
                          <div key={i} onClick={() => { setNewMsg(p => p + em); setShowEmoji(false); inputRef.current?.focus(); }}
                            style={{ fontSize: '1.35rem', cursor: 'pointer', padding: 3, borderRadius: 6, textAlign: 'center', transition: 'background 0.1s' }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                            {em}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick replies popover */}
                  {showQuickReplies && (
                    <div data-quick-replies style={{
                      position: 'absolute', bottom: '100%', left: '0.75rem',
                      background: '#1C1E21', border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 14, padding: '0.85rem', width: 340, maxHeight: 320,
                      overflowY: 'auto', boxShadow: '0 12px 32px rgba(0,0,0,0.6)',
                      zIndex: 35, animation: 'wa-fadeUp 0.15s ease'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: C.green, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Zap size={14} color="#fbbf24" /> Respostas Rápidas
                        </span>
                        <X size={15} style={{ cursor: 'pointer', color: '#9ca3af' }} onClick={() => setShowQuickReplies(false)} />
                      </div>

                      <input
                        type="text"
                        placeholder="Pesquisar resposta rápida..."
                        value={quickSearch}
                        onChange={e => setQuickSearch(e.target.value)}
                        style={{
                          width: '100%', padding: '0.45rem 0.75rem', borderRadius: 8,
                          background: '#26282D', border: '1px solid rgba(255,255,255,0.08)',
                          color: 'white', fontSize: '0.78rem', marginBottom: '0.65rem', outline: 'none'
                        }}
                      />

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        {templates
                          .filter(t => !quickSearch.trim() || t.name.toLowerCase().includes(quickSearch.toLowerCase()) || t.body.toLowerCase().includes(quickSearch.toLowerCase()))
                          .map((tpl) => (
                            <div
                              key={tpl.id}
                              onClick={() => {
                                const recipientName = selChat?.name && !selChat.name.includes('@') ? selChat.name : '';
                                const processedText = tpl.body.replace(/{nome}/gi, recipientName || 'amigo(a)');
                                setNewMsg(processedText);
                                setShowQuickReplies(false);
                                inputRef.current?.focus();
                              }}
                              style={{
                                padding: '0.55rem 0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.03)',
                                border: '1px solid rgba(255,255,255,0.06)', cursor: 'pointer',
                                transition: 'background 0.15s'
                              }}
                              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                              onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                            >
                              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'white', marginBottom: 2 }}>
                                {tpl.name}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {tpl.body}
                              </div>
                            </div>
                          ))}
                        {templates.length === 0 && (
                          <div style={{ fontSize: '0.74rem', color: '#9ca3af', textAlign: 'center', padding: '1rem' }}>
                            Nenhum template cadastrado.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleSend} className="wa-composer" style={{ padding: '0.5rem 1rem', display: 'flex', alignItems: 'flex-end', gap: '0.7rem' }}>
                    <div style={{ display: 'flex', gap: '0.65rem', color: 'rgba(255,255,255,0.48)', paddingBottom: '0.3rem', alignItems: 'center' }}>
                      <button type="button" data-emoji-btn onClick={() => setShowEmoji(v => !v)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: showEmoji ? C.green : 'rgba(255,255,255,0.5)', display: 'flex', alignItems: 'center', padding: 2 }}>
                        <Smile size={20} />
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Anexar arquivo, foto ou documento"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.5)', display: 'flex', alignItems: 'center', padding: 2 }}
                      >
                        <Paperclip size={20} />
                      </button>
                      <button
                        type="button"
                        data-quick-btn
                        onClick={() => setShowQuickReplies(v => !v)}
                        title="Respostas Rápidas / Templates"
                        style={{
                          background: showQuickReplies ? 'rgba(59, 130, 246,0.15)' : 'rgba(255,255,255,0.05)',
                          border: showQuickReplies ? '1px solid rgba(59, 130, 246,0.3)' : '1px solid rgba(255,255,255,0.1)',
                          borderRadius: 8,
                          cursor: 'pointer',
                          color: showQuickReplies ? C.green : 'rgba(255,255,255,0.7)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '3px 8px',
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <Zap size={13} color={showQuickReplies ? C.green : '#fbbf24'} />
                        <span className="wa-quick-label">Rápidas</span>
                      </button>
                    </div>
                    <textarea ref={inputRef} value={newMsg} onChange={e => {
                      const val = e.target.value;
                      setNewMsg(val);
                      if (val.startsWith('/') && val.length > 1) {
                        setShowQuickReplies(true);
                        setQuickSearch(val.slice(1));
                      }
                    }} onKeyDown={handleKey}
                      placeholder="Mensagem... (Enter para enviar, Shift+Enter para quebra de linha)"
                      disabled={sending} rows={1}
                      style={{ flex: 1, minWidth: 0, padding: '0.5rem 1rem', background: C.input, border: 'none', borderRadius: 24, boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.55), inset 0 -1px 0 rgba(255,255,255,0.04)', color: 'white', fontSize: '0.85rem', outline: 'none', lineHeight: 1.45, maxHeight: 120, overflowY: 'auto' }}
                      onInput={e => { const t = e.currentTarget; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; }}
                    />
                    <button type="submit" disabled={!newMsg.trim() || sending}
                      style={{ background: 'none', border: 'none', cursor: newMsg.trim() && !sending ? 'pointer' : 'default', opacity: newMsg.trim() && !sending ? 1 : 0.32, display: 'flex', alignItems: 'center', padding: '2px 2px 5px' }}>
                      {sending ? <Loader2 size={19} className="animate-spin" color={C.green} /> : <Send size={19} color={newMsg.trim() ? C.green : '#8696a0'} />}
                    </button>
                  </form>
                </div>
              </>
            ) : (
              /* Empty state */
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '1.1rem', padding: '2rem', background: '#1C1E21' }}>
                <div style={{ width: 82, height: 82, borderRadius: '50%', background: 'rgba(59, 130, 246,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid rgba(59, 130, 246,0.13)' }}>
                  <MessageSquare size={36} style={{ color: C.green }} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'white', fontWeight: 600 }}>WaJato Hub de Atendimento</h3>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'rgba(255,255,255,0.4)', textAlign: 'center', maxWidth: 360, lineHeight: 1.6 }}>
                  Selecione uma conversa na barra lateral para ler o histórico, enviar mensagens, áudios, anexos e gerenciar o lead no CRM.
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.25rem' }}>
                  {[`${chats.length} conversas`, `${chats.filter(c => (c.unreadCount || 0) > 0).length} não lidas`, `${chats.filter(c => c.id.endsWith('@g.us')).length} grupos`].map((s, i) => (
                    <span key={i} style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.04)', padding: '3px 12px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>{s}</span>
                  ))}
                </div>
                <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.25)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <CheckCheck size={12} color={C.accent} /> Conexão multichip segura e criptografada
                </div>
              </div>
            )}
          </div>

          {/* ════ CRM & CONTACT INTELLIGENCE DRAWER ════ */}
          {showInfo && selChat && (
            <div className="chat-info-drawer" style={{ width: 350, background: '#0d1b22', borderLeft: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', animation: 'wa-slideRight 0.22s ease', overflow: 'hidden', flexShrink: 0 }}>
              <div style={{ padding: '0.9rem 1.1rem', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'white', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Columns size={16} color={C.green} />
                  Inteligência CRM & Lead
                </span>
                <button type="button" onClick={() => setShowInfo(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.45)', display: 'flex', alignItems: 'center' }}>
                  <X size={16} />
                </button>
              </div>

              <div className="custom-scrollbar" style={{ flex: 1, overflowY: 'auto', padding: '1.25rem 1.1rem' }}>
                {/* Toast Feedback */}
                {crmToast && (
                  <div style={{ padding: '0.45rem 0.8rem', background: 'rgba(59, 130, 246,0.15)', border: '1px solid rgba(59, 130, 246,0.3)', borderRadius: 8, color: '#3b82f6', fontSize: '0.78rem', fontWeight: 600, textAlign: 'center', marginBottom: '1rem', animation: 'wa-fadeUp 0.2s ease' }}>
                    {crmToast}
                  </div>
                )}

                {/* Avatar big */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                  <Avatar 
                    name={selChat.name && !selChat.name.includes('@') ? selChat.name : (selChat.phoneNumber ? `+${selChat.phoneNumber}` : selChat.id.split('@')[0])} 
                    src={selChat.profilePicUrl}
                    size={76} 
                  />
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontWeight: 700, fontSize: '1rem', color: 'white', marginBottom: 3 }}>
                      {selChat.name && !selChat.name.includes('@') ? selChat.name : (selChat.phoneNumber ? `+${selChat.phoneNumber}` : selChat.id.split('@')[0])}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'rgba(255,255,255,0.45)', fontFamily: 'monospace' }}>
                      {isGroup ? '👥 Grupo do WhatsApp' : `+${selChat.phoneNumber || selChat.id.split('@')[0]}`}
                    </div>
                  </div>
                </div>

                {/* ── CRM Lead Management ── */}
                {!isGroup && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.25rem' }}>
                    
                    {/* Comercial Stage */}
                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.85rem', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.7rem', color: '#60a5fa', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>
                        <Columns size={13} />
                        Estágio Comercial no Funil
                      </label>
                      <select
                        disabled={savingCrm}
                        value={crmData?.stageId || ''}
                        onChange={(e) => handleUpdateCrmStage(e.target.value || null)}
                        style={{
                          width: '100%', padding: '0.5rem', borderRadius: 8,
                          background: '#26282D', border: '1px solid rgba(255,255,255,0.1)',
                          color: 'white', fontSize: '0.82rem', outline: 'none', cursor: 'pointer'
                        }}
                      >
                        <option value="">📥 Sem Estágio (Inbox Geral)</option>
                        {crmStages.map((s) => (
                          <option key={s.id} value={s.id}>
                            ● {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Opportunity Value */}
                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.85rem', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.7rem', color: '#3b82f6', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>
                        <DollarSign size={13} />
                        Valor da Negociação (R$)
                      </label>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <div style={{ position: 'relative', flex: 1 }}>
                          <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#3b82f6', fontWeight: 700, fontSize: '0.8rem' }}>
                            R$
                          </span>
                          <input
                            type="number"
                            step="any"
                            placeholder="0,00"
                            value={valueDraft}
                            onChange={(e) => setValueDraft(e.target.value === '' ? '' : parseFloat(e.target.value))}
                            style={{
                              width: '100%', padding: '0.45rem 0.5rem 0.45rem 2rem', borderRadius: 8,
                              background: '#26282D', border: '1px solid rgba(255,255,255,0.1)',
                              color: 'white', fontSize: '0.82rem', outline: 'none'
                            }}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={savingCrm}
                          onClick={handleSaveCrmValue}
                          style={{
                            padding: '0.45rem 0.75rem', borderRadius: 8, background: '#3b82f6',
                            color: '#0f172a', fontWeight: 700, fontSize: '0.76rem', border: 'none', cursor: 'pointer'
                          }}
                        >
                          Salvar
                        </button>
                      </div>
                    </div>

                    {/* AI Chatbot Controls */}
                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.85rem', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.7rem', color: '#a78bfa', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>
                        <Bot size={13} />
                        Automação / Chatbot IA
                      </label>
                      {crmData?.chatbotPausedUntil && new Date(crmData.chatbotPausedUntil) > new Date() ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ fontSize: '0.74rem', color: '#f59e0b', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.25)', padding: '5px 8px', borderRadius: 6 }}>
                            ⏸️ IA pausada até {new Date(crmData.chatbotPausedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({new Date(crmData.chatbotPausedUntil).toLocaleDateString()})
                          </div>
                          <button
                            type="button"
                            disabled={savingCrm}
                            onClick={() => handlePauseChatbot(null)}
                            style={{
                              width: '100%', padding: '0.45rem', borderRadius: 6, background: '#3b82f6',
                              color: '#0f172a', fontWeight: 700, fontSize: '0.74rem', border: 'none', cursor: 'pointer'
                            }}
                          >
                            Reativar IA Agora
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ fontSize: '0.74rem', color: '#3b82f6', background: 'rgba(59, 130, 246,0.12)', border: '1px solid rgba(59, 130, 246,0.25)', padding: '5px 8px', borderRadius: 6 }}>
                            🤖 IA Ativa (Respondendo automaticamente)
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                            <button
                              type="button"
                              disabled={savingCrm}
                              onClick={() => handlePauseChatbot(30)}
                              style={{ padding: '0.38rem', borderRadius: 6, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', color: 'white', fontSize: '0.68rem', cursor: 'pointer' }}
                            >
                              Pausar 30m
                            </button>
                            <button
                              type="button"
                              disabled={savingCrm}
                              onClick={() => handlePauseChatbot(120)}
                              style={{ padding: '0.38rem', borderRadius: 6, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', color: 'white', fontSize: '0.68rem', cursor: 'pointer' }}
                            >
                              Pausar 2h
                            </button>
                            <button
                              type="button"
                              disabled={savingCrm}
                              onClick={() => handlePauseChatbot(1440)}
                              style={{ padding: '0.38rem', borderRadius: 6, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', color: 'white', fontSize: '0.68rem', cursor: 'pointer' }}
                            >
                              Pausar 24h
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Contact Tags */}
                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.85rem', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.7rem', color: '#9ca3af', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>
                        <Tag size={13} />
                        Tags do Contato
                      </label>
                      <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                        {(crmData?.tags || []).map((t) => (
                          <span key={t} style={{ fontSize: '0.7rem', padding: '0.15rem 0.45rem', backgroundColor: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.25)', borderRadius: 5, color: '#93c5fd', display: 'flex', alignItems: 'center', gap: 3 }}>
                            {t}
                            <X size={11} style={{ cursor: 'pointer' }} onClick={() => handleRemoveCrmTag(t)} />
                          </span>
                        ))}
                        {(crmData?.tags || []).length === 0 && (
                          <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.3)', fontStyle: 'italic' }}>
                            Nenhuma tag.
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <input
                          type="text"
                          placeholder="Nova tag..."
                          value={newTagInput}
                          onChange={e => setNewTagInput(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCrmTag(); } }}
                          style={{ flex: 1, padding: '0.4rem 0.6rem', borderRadius: 6, background: '#26282D', border: '1px solid rgba(255,255,255,0.08)', color: 'white', fontSize: '0.78rem', outline: 'none' }}
                        />
                        <button
                          type="button"
                          onClick={handleAddCrmTag}
                          style={{ padding: '0.4rem 0.65rem', borderRadius: 6, background: 'rgba(255,255,255,0.08)', color: 'white', fontSize: '0.74rem', border: 'none', cursor: 'pointer' }}
                        >
                          + Tag
                        </button>
                      </div>
                    </div>

                    {/* Internal Notes */}
                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.85rem', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.7rem', color: '#f59e0b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>
                        <StickyNote size={13} />
                        Anotações Internas da Equipe
                      </label>
                      <textarea
                        placeholder="Observações do atendimento, preferências, combinados..."
                        value={notesDraft}
                        onChange={e => setNotesDraft(e.target.value)}
                        style={{ width: '100%', minHeight: '80px', padding: '0.5rem', borderRadius: 8, background: '#26282D', border: '1px solid rgba(255,255,255,0.08)', color: 'white', fontSize: '0.78rem', outline: 'none', lineHeight: 1.4, resize: 'vertical' }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.45rem' }}>
                        <button
                          type="button"
                          disabled={savingCrm}
                          onClick={handleSaveCrmNotes}
                          style={{ padding: '0.35rem 0.75rem', borderRadius: 6, background: 'rgba(245,158,11,0.2)', border: '1px solid rgba(245,158,11,0.4)', color: '#fbbf24', fontSize: '0.74rem', fontWeight: 600, cursor: 'pointer' }}
                        >
                          Salvar Anotação
                        </button>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <button
                        type="button"
                        onClick={() => {
                          const num = selChat.phoneNumber || selChat.id.split('@')[0];
                          router.push(`/crm?search=${num.replace(/\D/g, '')}`);
                        }}
                        style={{
                          width: '100%', padding: '0.55rem', borderRadius: 8,
                          background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)',
                          color: '#60a5fa', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                        }}
                      >
                        <Columns size={14} />
                        Visualizar no Funil Kanban
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleOptOut}
                        style={{
                          width: '100%', padding: '0.55rem', borderRadius: 8,
                          background: crmData?.optOut ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.04)',
                          border: crmData?.optOut ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(255,255,255,0.06)',
                          color: crmData?.optOut ? '#f87171' : 'rgba(255,255,255,0.5)',
                          fontSize: '0.76rem', fontWeight: 500, cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                        }}
                      >
                        {crmData?.optOut ? '🚫 Contato em Opt-Out (Ativado)' : 'Marcar como Opt-Out'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Technical Info */}
                <div style={{ background: 'rgba(255,255,255,0.02)', borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.04)', marginBottom: '1rem' }}>
                  {[
                    { label: 'Número / JID', value: selChat.phoneNumber ? `+${selChat.phoneNumber}` : selChat.id.split('@')[0] },
                    { label: 'Chip Conectado', value: selChat.instanceName || selInstance || 'Todas' },
                    { label: 'Tipo de Chat', value: isGroup ? 'Grupo' : 'Individual' },
                    { label: 'Total de Mensagens', value: String(messages.length) },
                  ].map((row, i, arr) => (
                    <div key={i} style={{ padding: '0.55rem 0.85rem', borderBottom: i < arr.length - 1 ? '1px solid rgba(255,255,255,0.03)' : 'none' }}>
                      <div style={{ fontSize: '0.62rem', color: 'rgba(255,255,255,0.35)', marginBottom: 2, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{row.label}</div>
                      <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.65)' }}>{row.value}</div>
                    </div>
                  ))}
                </div>

                {/* Edit Contact Button */}
                {!isGroup && (
                  <button
                    type="button"
                    onClick={() => {
                      const numberOnly = selChat.phoneNumber || selChat.id.split('@')[0];
                      const initialName = selChat.name && !selChat.name.includes('@') ? selChat.name : '';
                      openEditContactModal(numberOnly, initialName);
                    }}
                    style={{
                      width: '100%', padding: '0.55rem',
                      borderRadius: 8, background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.6)',
                      fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                    }}
                  >
                    <UserPlus size={14} />
                    Editar Dados Cadastrais
                  </button>
                )}

                {/* Group Members List */}
                {isGroup && (
                  <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div style={{ fontSize: '0.7rem', color: C.green, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Membros do Grupo ({groupMembers.length})
                    </div>
                    {loadingMembers ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'rgba(255,255,255,0.38)', fontSize: '0.78rem', padding: '0.5rem 0' }}>
                        <Loader2 className="animate-spin" size={14} style={{ color: C.green }} />
                        Carregando membros...
                      </div>
                    ) : groupMembers.length === 0 ? (
                      <div style={{ fontSize: '0.76rem', color: 'rgba(255,255,255,0.38)', fontStyle: 'italic' }}>
                        Nenhum membro encontrado.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '310px', overflowY: 'auto', paddingRight: '4px' }}>
                        {groupMembers.map((member, i) => {
                          const name = member.name || member.id.split('@')[0];
                          const isAdmin = member.admin === 'admin' || member.admin === 'superadmin';
                          return (
                            <div 
                              key={i} 
                              style={{ 
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                                padding: '0.5rem 0.6rem', background: 'rgba(255,255,255,0.03)', 
                                borderRadius: 8, border: '1px solid rgba(255,255,255,0.04)' 
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
                                <Avatar name={name} size={28} />
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'white', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {name}
                                  </div>
                                  <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.35)' }}>
                                    {member.id.split('@')[0]}
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                {isAdmin && (
                                  <span style={{ fontSize: '0.55rem', padding: '1px 5px', background: 'rgba(59, 130, 246,0.15)', color: C.green, borderRadius: 4, fontWeight: 700 }}>
                                    Admin
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openDirectChat(member.id, member.name || '')}
                                  title="Conversar no privado"
                                  style={{
                                    background: 'rgba(255,255,255,0.06)', border: 'none', cursor: 'pointer',
                                    width: 26, height: 26, borderRadius: '50%', display: 'flex',
                                    alignItems: 'center', justifyContent: 'center', color: 'white',
                                    transition: 'background 0.15s'
                                  }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(59, 130, 246,0.2)'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                                >
                                  <MessageSquare size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ════ ATTACHMENT PREVIEW MODAL ════ */}
        {attachmentFile && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 9998,
            background: 'rgba(11,20,26,0.88)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem'
          }} onClick={() => setAttachmentFile(null)}>
            <div style={{
              width: '100%', maxWidth: 460, background: '#1C1E21', borderRadius: 16, border: '1px solid rgba(255,255,255,0.08)',
              padding: '1.5rem', boxShadow: '0 24px 48px rgba(0,0,0,0.55)', color: 'white'
            }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Paperclip size={16} color={C.green} /> Enviar Arquivo / Mídia
                </h4>
                <button type="button" onClick={() => setAttachmentFile(null)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer' }}><X size={18} /></button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.25)', borderRadius: 12, padding: '1rem', marginBottom: '1rem', minHeight: 150 }}>
                {attachmentPreview ? (
                  attachmentFile.type.startsWith('video/') ? (
                    <video src={attachmentPreview} controls style={{ maxHeight: 200, maxWidth: '100%', borderRadius: 8 }} />
                  ) : (
                    <img src={attachmentPreview} alt="Preview" style={{ maxHeight: 200, maxWidth: '100%', borderRadius: 8, objectFit: 'contain' }} />
                  )
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                    <FileText size={48} color={C.green} />
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{attachmentFile.name}</span>
                    <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.45)' }}>{(attachmentFile.size / 1024).toFixed(1)} KB</span>
                  </div>
                )}
              </div>

              <input
                type="text"
                placeholder="Adicionar legenda (opcional)..."
                value={attachmentCaption}
                onChange={e => setAttachmentCaption(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleSendAttachment(); }}
                style={{
                  width: '100%', padding: '0.65rem 0.85rem', borderRadius: 8, background: '#26282D',
                  border: '1px solid rgba(255,255,255,0.08)', color: 'white', fontSize: '0.85rem',
                  outline: 'none', marginBottom: '1.25rem'
                }}
              />

              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setAttachmentFile(null)}
                  style={{ flex: 1, padding: '0.6rem', borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: 'none', color: 'white', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer' }}>
                  Cancelar
                </button>
                <button type="button" disabled={uploadingAttachment} onClick={handleSendAttachment}
                  style={{ flex: 1, padding: '0.6rem', borderRadius: 8, background: C.green, border: 'none', color: '#101114', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  {uploadingAttachment ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  {uploadingAttachment ? 'Enviando...' : 'Enviar Agora'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ════ LIGHTBOX ZOOM MODAL ════ */}
        {lightboxMedia && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 10000,
            background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(12px)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            padding: '2rem'
          }} onClick={() => setLightboxMedia(null)}>
            {/* Top controls */}
            <div style={{
              position: 'absolute', top: 20, right: 24, display: 'flex', alignItems: 'center', gap: 12,
              zIndex: 10001
            }} onClick={e => e.stopPropagation()}>
              <a
                href={lightboxMedia.url}
                download
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)',
                  color: 'white', borderRadius: 8, padding: '6px 14px', fontSize: '0.78rem', fontWeight: 600,
                  textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 6, backdropFilter: 'blur(6px)'
                }}
              >
                <Download size={14} /> Baixar
              </a>
              <a
                href={lightboxMedia.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)',
                  color: 'white', borderRadius: 8, padding: '6px 14px', fontSize: '0.78rem', fontWeight: 600,
                  textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 6, backdropFilter: 'blur(6px)'
                }}
              >
                <ExternalLink size={14} /> Abrir original
              </a>
              <button
                type="button"
                onClick={() => setLightboxMedia(null)}
                style={{
                  background: 'rgba(255,255,255,0.15)', border: 'none', color: 'white',
                  borderRadius: '50%', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Media Content */}
            <div style={{ maxWidth: '90vw', maxHeight: '82vh', display: 'flex', flexDirection: 'column', alignItems: 'center' }} onClick={e => e.stopPropagation()}>
              {lightboxMedia.type === 'video' ? (
                <video src={lightboxMedia.url} controls autoPlay style={{ maxWidth: '90vw', maxHeight: '75vh', borderRadius: 12, boxShadow: '0 20px 50px rgba(0,0,0,0.8)' }} />
              ) : (
                <img src={lightboxMedia.url} alt="Lightbox" style={{ maxWidth: '90vw', maxHeight: '75vh', objectFit: 'contain', borderRadius: 12, boxShadow: '0 20px 50px rgba(0,0,0,0.8)' }} />
              )}
              {lightboxMedia.caption && (
                <div style={{
                  marginTop: 14, color: 'white', fontSize: '0.92rem', background: 'rgba(0,0,0,0.65)',
                  padding: '8px 18px', borderRadius: 10, backdropFilter: 'blur(8px)', textAlign: 'center',
                  maxWidth: '80vw'
                }}>
                  {lightboxMedia.caption}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ════ CONTEXT MENU ════ */}
        {ctxMenu && (
          <div style={{ position: 'fixed', top: Math.min(ctxMenu.y, window.innerHeight - 200), left: Math.min(ctxMenu.x, window.innerWidth - 180), background: '#26282D', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 11, padding: '0.3rem', boxShadow: '0 10px 28px rgba(0,0,0,0.55)', zIndex: 1000, minWidth: 170, animation: 'wa-fadeUp 0.12s ease' }}
            onClick={e => e.stopPropagation()}>
            {[
              { icon: <Reply size={14} />, label: 'Responder', action: () => { setReplyTo(ctxMenu.msg); setCtxMenu(null); inputRef.current?.focus(); } },
              { icon: <Copy size={14} />, label: 'Copiar texto', action: () => { copy(getMsgText(ctxMenu.msg)); setCtxMenu(null); }, disabled: !getMsgText(ctxMenu.msg) },
              { icon: <Star size={14} />, label: 'Destacar', action: () => setCtxMenu(null) },
              { icon: <Forward size={14} />, label: 'Encaminhar', action: () => setCtxMenu(null) },
            ].filter(item => !item.disabled).map((item, i) => (
              <div key={i} className="wa-ctx-item" onClick={item.action}
                style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.48rem 0.75rem', borderRadius: 7, cursor: 'pointer', color: 'rgba(255,255,255,0.78)', fontSize: '0.81rem', transition: 'background 0.1s' }}>
                {item.icon}{item.label}
              </div>
            ))}
          </div>
        )}

        {/* ════ STATUSES MODAL ════ */}
        {showStatusModal && (
          <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(11, 20, 26, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, backdropFilter: 'blur(8px)'
          }} onClick={() => setShowStatusModal(false)}>
            <div className="wa-status-modal" style={{
              width: '820px', height: '560px', background: '#1C1E21',
              borderRadius: 16, border: '1px solid rgba(255,255,255,0.08)',
              display: 'grid', gridTemplateColumns: '320px 1fr', overflow: 'hidden',
              boxShadow: '0 24px 48px rgba(0,0,0,0.5)'
            }} onClick={e => e.stopPropagation()}>
              
              {/* Left Side: status updates feed and post status trigger */}
              <div style={{
                background: '#101114', borderRight: '1px solid rgba(255,255,255,0.06)',
                display: 'flex', flexDirection: 'column', height: '100%'
              }}>
                {/* Header */}
                <div style={{ padding: '1rem', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.98rem', fontWeight: 700, color: 'white' }}>Status</span>
                  <button type="button" onClick={() => setShowStatusModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.45)' }}><X size={17} /></button>
                </div>

                {/* Meu Status item */}
                <div style={{ padding: '0.85rem 1rem', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', background: selectedContactJid === 'me' ? 'rgba(255,255,255,0.04)' : 'transparent' }}
                  onClick={() => setSelectedContactJid('me')}>
                  <div style={{ width: 44, height: 44, borderRadius: '50%', background: C.green, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#101114' }}>
                    <Plus size={20} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'white' }}>Meu Status</div>
                    <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.38)' }}>Enviar nova atualização</div>
                  </div>
                </div>

                {/* Recent updates feed */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem 0' }}>
                  <div style={{ fontSize: '0.65rem', color: C.green, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', padding: '0.5rem 1rem 0.25rem' }}>
                    Atualizações Recentes
                  </div>
                  
                  {loadingStatuses ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', gap: 7, color: 'rgba(255,255,255,0.35)', fontSize: '0.78rem' }}>
                      <Loader2 size={13} className="animate-spin" /> Carregando...
                    </div>
                  ) : statusesList.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'rgba(255,255,255,0.22)', fontSize: '0.78rem' }}>Nenhum status recente.</div>
                  ) : (
                    statusesList.map(contact => {
                      const isActive = selectedContactJid === contact.senderJid;
                      const hasUnread = true; 
                      return (
                        <div key={contact.senderJid}
                          onClick={() => { setSelectedContactJid(contact.senderJid); setCurrentStoryIndex(0); }}
                          style={{
                            display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem', cursor: 'pointer',
                            background: isActive ? 'rgba(255,255,255,0.04)' : 'transparent',
                            transition: 'background 0.1s'
                          }}
                          className="wa-ctx-item">
                          
                          {/* Avatar with Status indicator ring */}
                          <div style={{
                            position: 'relative', width: 44, height: 44, borderRadius: '50%',
                            padding: 2, border: hasUnread ? `2px solid ${C.green}` : '2px solid transparent',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                          }}>
                            <Avatar name={contact.senderName} src={contact.profilePicUrl} size={36} />
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'white', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {contact.senderName}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.35)' }}>
                              {fmtDate(new Date(contact.statuses[contact.statuses.length - 1].createdAt).getTime() / 1000)}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Side: viewer or publisher form */}
              <div style={{ background: '#101114', display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
                
                {/* 1. MEU STATUS PUBLISHER FORM */}
                {selectedContactJid === 'me' && (
                  <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between', overflow: 'hidden' }}>
                    <div style={{ maxHeight: '420px', overflowY: 'auto', paddingRight: '0.4rem', marginBottom: '1rem' }}>
                      <h3 style={{ margin: '0 0 1.2rem 0', fontSize: '1.05rem', color: 'white', fontWeight: 700 }}>Enviar Atualização de Status</h3>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div>
                          <label style={{ fontSize: '0.68rem', color: C.green, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 6 }}>
                            Tipo de Status
                          </label>
                          <div style={{ display: 'flex', gap: 10 }}>
                            <button type="button" onClick={() => setPostType('text')}
                              style={{ flex: 1, padding: '0.45rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', background: postType === 'text' ? C.green : '#1C1E21', color: postType === 'text' ? '#101114' : 'white', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                              Apenas Texto
                            </button>
                            <button type="button" onClick={() => setPostType('image')}
                              style={{ flex: 1, padding: '0.45rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', background: postType === 'image' ? C.green : '#1C1E21', color: postType === 'image' ? '#101114' : 'white', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                              Imagem com Legenda
                            </button>
                            <button type="button" onClick={() => setPostType('video')}
                              style={{ flex: 1, padding: '0.45rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', background: postType === 'video' ? C.green : '#1C1E21', color: postType === 'video' ? '#101114' : 'white', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                              Vídeo com Legenda
                            </button>
                          </div>
                        </div>

                        <div>
                          <label style={{ fontSize: '0.68rem', color: C.green, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 6 }}>
                            {postType === 'text' ? 'Texto do Status' : postType === 'image' ? 'Legenda da Imagem' : 'Legenda do Vídeo'}
                          </label>
                          <textarea
                            value={postContent}
                            onChange={e => setPostContent(e.target.value)}
                            placeholder={postType === 'text' ? 'O que você está pensando hoje?' : postType === 'image' ? 'Insira a legenda que acompanhará a foto...' : 'Insira a legenda que acompanhará o vídeo...'}
                            maxLength={postType === 'text' ? 240 : 1000}
                            style={{
                              width: '100%', height: '100px', padding: '0.65rem 0.8rem', background: '#1C1E21',
                              border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, color: 'white',
                              fontSize: '0.82rem', outline: 'none'
                            }}
                          />
                        </div>

                        {(postType === 'image' || postType === 'video') && (
                          <div>
                            <label style={{ fontSize: '0.68rem', color: C.green, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 6 }}>
                              Arquivo de {postType === 'image' ? 'Imagem' : 'Vídeo'}
                            </label>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                              <input
                                type="file"
                                accept={postType === 'image' ? 'image/*' : 'video/*'}
                                onChange={handleStatusFileChange}
                                style={{ display: 'none' }}
                                id="status-file-upload"
                              />
                              <label htmlFor="status-file-upload" style={{
                                width: '100%', padding: '0.65rem 0.8rem', background: '#1C1E21',
                                border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, color: 'white',
                                fontSize: '0.82rem', outline: 'none', cursor: 'pointer', textAlign: 'center',
                                display: 'block', fontWeight: 600
                              }}>
                                📁 {selectedStatusFile ? `Selecionado: ${selectedStatusFile.name}` : `Selecionar arquivo de ${postType === 'image' ? 'imagem' : 'vídeo'}`}
                              </label>

                              {uploadedMediaPreview && (
                                <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0', border: '1px dashed rgba(255,255,255,0.1)', borderRadius: 8, padding: 8 }}>
                                  {postType === 'image' ? (
                                    <img src={uploadedMediaPreview} alt="Preview" style={{ maxWidth: '100%', maxHeight: 120, borderRadius: 6, objectFit: 'contain' }} />
                                  ) : (
                                    <video src={uploadedMediaPreview} controls style={{ maxWidth: '100%', maxHeight: 120, borderRadius: 6 }} />
                                  )}
                                </div>
                              )}

                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'rgba(255,255,255,0.2)', fontSize: '0.72rem', margin: '4px 0' }}>
                                <div style={{ height: 1, flex: 1, background: 'rgba(255,255,255,0.05)' }} />
                                <span>OU usar URL</span>
                                <div style={{ height: 1, flex: 1, background: 'rgba(255,255,255,0.05)' }} />
                              </div>

                              <input
                                type="text"
                                value={postMediaUrl}
                                onChange={e => {
                                  setPostMediaUrl(e.target.value);
                                  setSelectedStatusFile(null);
                                  setUploadedMediaPreview('');
                                }}
                                placeholder={postType === 'image' ? 'https://exemplo.com/foto.jpg' : 'https://exemplo.com/video.mp4'}
                                style={{
                                  width: '100%', padding: '0.55rem 0.8rem', background: '#1C1E21',
                                  border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, color: 'white',
                                  fontSize: '0.82rem', outline: 'none'
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
                      <button type="button" onClick={() => setSelectedContactJid(null)}
                        style={{ flex: 1, padding: '0.55rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: 'none', color: 'white', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer' }}>
                        Cancelar
                      </button>
                      <button type="button"
                        disabled={postingStatus || !postContent.trim() || ((postType === 'image' || postType === 'video') && !postMediaUrl.trim() && !uploadedMediaPreview)}
                        onClick={async () => {
                          try {
                            setPostingStatus(true);
                            const inst = selInstance !== 'all' ? selInstance : (instances[0]?.name || '');
                            const res = await fetch('/api/chat/status', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                instanceName: inst,
                                type: postType,
                                content: postContent,
                                mediaUrl: (postType === 'image' || postType === 'video') ? (uploadedMediaPreview || postMediaUrl) : undefined,
                              }),
                            });
                            if (res.ok) {
                              setPostContent('');
                              setPostMediaUrl('');
                              setSelectedStatusFile(null);
                              setUploadedMediaPreview('');
                              fetchStatuses();
                              setSelectedContactJid(null);
                            } else {
                              const data = await res.json();
                              alert(data.error || 'Erro ao publicar status.');
                            }
                          } catch (err) {
                            console.error('Erro ao postar status:', err);
                          } finally {
                            setPostingStatus(false);
                          }
                        }}
                        style={{ flex: 1, padding: '0.55rem', borderRadius: 8, background: C.green, border: 'none', color: '#101114', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        {postingStatus ? <Loader2 size={14} className="animate-spin" /> : null}
                        {postingStatus ? 'Publicando...' : 'Publicar Status'}
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. CONTACT STATUS STORY VIEWER */}
                {selectedContactJid && selectedContactJid !== 'me' && (() => {
                  const contact = statusesList.find(c => c.senderJid === selectedContactJid);
                  if (!contact) return null;
                  const activeStory = contact.statuses[currentStoryIndex];
                  if (!activeStory) return null;

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between', padding: '1.25rem' }}>
                      
                      {/* Story Progress Indicator */}
                      <div style={{ display: 'flex', gap: 4, width: '100%', marginBottom: 12 }}>
                        {contact.statuses.map((s: any, idx: number) => (
                          <div key={s.id} style={{
                            flex: 1, height: 3, borderRadius: 1.5,
                            background: idx <= currentStoryIndex ? C.green : 'rgba(255,255,255,0.2)'
                          }} />
                        ))}
                      </div>

                      {/* Header info */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'white', marginBottom: '1.5rem', flexShrink: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Avatar name={contact.senderName} src={contact.profilePicUrl} size={34} />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{contact.senderName}</div>
                            <div style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.45)' }}>
                              {fmtTime(new Date(activeStory.createdAt).getTime() / 1000)}
                            </div>
                          </div>
                        </div>
                        <button type="button" onClick={() => setSelectedContactJid(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)' }}><X size={18} /></button>
                      </div>

                      {/* Core Content Viewer (centered) */}
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0, position: 'relative' }}>
                        
                        {/* Text Status */}
                        {activeStory.mediaType === 'text' && (
                          <div style={{
                            width: '100%', height: '100%', maxHeight: '340px', borderRadius: 12,
                            background: 'linear-gradient(135deg, #009688, #00796b)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            padding: '2rem', textAlign: 'center', color: 'white',
                            fontSize: '1.25rem', fontWeight: 600, overflowY: 'auto'
                          }}>
                            {activeStory.content}
                          </div>
                        )}

                        {/* Image Status */}
                        {activeStory.mediaType === 'image' && (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%', position: 'relative' }}>
                            <img src={activeStory.mediaUrl} alt="Status"
                              style={{ maxWidth: '100%', maxHeight: '310px', objectFit: 'contain', borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)' }} />
                            {activeStory.content && (
                              <div style={{
                                position: 'absolute', bottom: 10, left: 10, right: 10,
                                background: 'rgba(0,0,0,0.6)', padding: '6px 12px', borderRadius: 8,
                                color: 'white', fontSize: '0.81rem', textAlign: 'center',
                                backdropFilter: 'blur(4px)', border: '1px solid rgba(255,255,255,0.05)'
                              }}>
                                {activeStory.content}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Video Status */}
                        {activeStory.mediaType === 'video' && (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%', position: 'relative' }}>
                            <video src={activeStory.mediaUrl} controls autoPlay
                              style={{ maxWidth: '100%', maxHeight: '310px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)', background: '#000' }} />
                            {activeStory.content && (
                              <div style={{
                                position: 'absolute', bottom: 10, left: 10, right: 10,
                                background: 'rgba(0,0,0,0.6)', padding: '6px 12px', borderRadius: 8,
                                color: 'white', fontSize: '0.81rem', textAlign: 'center',
                                backdropFilter: 'blur(4px)', border: '1px solid rgba(255,255,255,0.05)'
                              }}>
                                {activeStory.content}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Controls footer */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem', flexShrink: 0 }}>
                        <button type="button"
                          disabled={currentStoryIndex === 0}
                          onClick={() => setCurrentStoryIndex(currentStoryIndex - 1)}
                          style={{ padding: '0.45rem 1rem', borderRadius: 6, border: 'none', background: 'rgba(255,255,255,0.06)', color: 'white', fontSize: '0.78rem', fontWeight: 600, cursor: currentStoryIndex === 0 ? 'default' : 'pointer', opacity: currentStoryIndex === 0 ? 0.3 : 1 }}>
                          Anterior
                        </button>
                        
                        {currentStoryIndex < contact.statuses.length - 1 ? (
                          <button type="button"
                            onClick={() => setCurrentStoryIndex(currentStoryIndex + 1)}
                            style={{ padding: '0.45rem 1rem', borderRadius: 6, border: 'none', background: C.green, color: '#101114', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}>
                            Próximo
                          </button>
                        ) : (
                          <button type="button"
                            onClick={() => setSelectedContactJid(null)}
                            style={{ padding: '0.45rem 1rem', borderRadius: 6, border: 'none', background: 'rgba(255,255,255,0.06)', color: 'white', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}>
                            Fechar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 3. DEFAULT STATE (NO STATUS SELECTED) */}
                {!selectedContactJid && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '1rem', color: 'rgba(255,255,255,0.3)', padding: '2rem', textAlign: 'center' }}>
                    <CircleDot size={44} style={{ color: C.green }} />
                    <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'white' }}>Nenhum Status Selecionado</div>
                    <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.35)', maxWidth: '240px' }}>
                      Clique em um contato na barra lateral ou em "Meu Status" para postar uma atualização.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ════ MODAL: SALVAR / EDITAR CONTATO NO CRM ════ */}
        {showEditContactModal && (
          <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(11, 20, 26, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1100, backdropFilter: 'blur(8px)'
          }} onClick={() => setShowEditContactModal(false)}>
            <div style={{
              width: '420px', maxWidth: '92vw', maxHeight: '92dvh', overflowY: 'auto', background: '#1C1E21',
              borderRadius: 16, border: '1px solid rgba(255,255,255,0.08)',
              padding: '1.5rem',
              boxShadow: '0 24px 48px rgba(0,0,0,0.5)',
              color: 'white'
            }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>Editar / Salvar no CRM</h3>
                <button type="button" onClick={() => setShowEditContactModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.45)', display: 'flex', alignItems: 'center' }}><X size={17} /></button>
              </div>

              <form onSubmit={handleSaveContact} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: '0.78rem', color: C.green, fontWeight: 700, textTransform: 'uppercase' }}>Telefone (Apenas leitura)</label>
                  <input
                    type="text"
                    disabled
                    value={editingContact.phone}
                    style={{
                      padding: '0.55rem 0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem', outline: 'none'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: '0.78rem', color: C.green, fontWeight: 700, textTransform: 'uppercase' }}>Nome</label>
                  <input
                    type="text"
                    required
                    placeholder="Nome do contato"
                    value={editingContact.name}
                    onChange={(e) => setEditingContact({ ...editingContact, name: e.target.value })}
                    style={{
                      padding: '0.55rem 0.75rem', borderRadius: 8, background: '#26282D',
                      border: '1px solid rgba(255,255,255,0.08)', color: 'white', fontSize: '0.85rem', outline: 'none'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: '0.78rem', color: C.green, fontWeight: 700, textTransform: 'uppercase' }}>Grupo de Contatos</label>
                  <select
                    value={editingContact.groupId}
                    onChange={(e) => setEditingContact({ ...editingContact, groupId: e.target.value })}
                    style={{
                      padding: '0.55rem 0.75rem', borderRadius: 8, background: '#26282D',
                      border: '1px solid rgba(255,255,255,0.08)', color: 'white', fontSize: '0.85rem', outline: 'none', cursor: 'pointer'
                    }}
                  >
                    <option value="" style={{ background: '#1C1E21' }}>Sem grupo (Avulso)</option>
                    {contactGroups.map((g) => (
                      <option key={g.id} value={g.id} style={{ background: '#1C1E21' }}>{g.name}</option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: '0.78rem', color: C.green, fontWeight: 700, textTransform: 'uppercase' }}>Tags (Separadas por vírgula)</label>
                  <input
                    type="text"
                    placeholder="ex: vip, interesse, lead"
                    value={editingContact.tags}
                    onChange={(e) => setEditingContact({ ...editingContact, tags: e.target.value })}
                    style={{
                      padding: '0.55rem 0.75rem', borderRadius: 8, background: '#26282D',
                      border: '1px solid rgba(255,255,255,0.08)', color: 'white', fontSize: '0.85rem', outline: 'none'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowEditContactModal(false)}
                    style={{
                      flex: 1, padding: '0.55rem', borderRadius: 8, background: 'transparent',
                      border: '1px solid rgba(255,255,255,0.1)', color: 'white', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer'
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingContact}
                    style={{
                      flex: 1, padding: '0.55rem', borderRadius: 8, background: C.green,
                      border: 'none', color: '#101114', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                    }}
                  >
                    {savingContact ? <Loader2 size={14} className="animate-spin" /> : null}
                    {savingContact ? 'Salvando...' : 'Salvar'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
