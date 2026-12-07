'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, CheckCheck, Clock, Pause, Play, Volume2 } from 'lucide-react';
import { avatarColor, initials, type Message } from './chat-types';

export function Avatar({
  name,
  src,
  size = 42,
}: {
  name: string;
  src?: string | null;
  size?: number;
}) {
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
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        fontWeight: 700,
        color: 'white',
        userSelect: 'none',
        fontSize: size < 36 ? '0.68rem' : size < 52 ? '0.84rem' : '1.2rem',
      }}
    >
      {initials(name || '?')}
    </div>
  );
}

export function AudioPlayer({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(0);
  const [rate, setRate] = useState<number>(1);

  const toggle = () => {
    if (!ref.current) return;
    if (playing) ref.current.pause();
    else ref.current.play().catch(console.error);
  };

  const toggleRate = () => {
    const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(next);
    if (ref.current) ref.current.playbackRate = next;
  };

  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const p = () => setPlaying(true);
    const pa = () => setPlaying(false);
    const t = () => setCur(a.currentTime);
    const m = () => setDur(a.duration);
    const e = () => {
      setPlaying(false);
      setCur(0);
    };
    a.addEventListener('play', p);
    a.addEventListener('pause', pa);
    a.addEventListener('timeupdate', t);
    a.addEventListener('loadedmetadata', m);
    a.addEventListener('ended', e);
    return () => {
      a.removeEventListener('play', p);
      a.removeEventListener('pause', pa);
      a.removeEventListener('timeupdate', t);
      a.removeEventListener('loadedmetadata', m);
      a.removeEventListener('ended', e);
    };
  }, []);

  const fmt = (v: number) =>
    isNaN(v)
      ? '0:00'
      : `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.65rem',
        padding: '0.45rem 0.75rem',
        background: 'rgba(255,255,255,0.06)',
        borderRadius: 12,
        minWidth: 260,
      }}
    >
      <audio ref={ref} src={src} preload="metadata" />
      <button
        type="button"
        onClick={toggle}
        style={{
          width: 34,
          height: 34,
          borderRadius: '50%',
          border: 'none',
          background: '#3b82f6',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          color: '#0f172a',
          flexShrink: 0,
        }}
      >
        {playing ? (
          <Pause size={14} fill="currentColor" />
        ) : (
          <Play size={14} fill="currentColor" style={{ marginLeft: 2 }} />
        )}
      </button>
      <div style={{ flex: 1 }}>
        <div
          style={{
            height: 5,
            background: 'rgba(255,255,255,0.15)',
            borderRadius: 3,
            cursor: 'pointer',
          }}
          onClick={(e) => {
            if (!ref.current || !dur) return;
            const r = e.currentTarget.getBoundingClientRect();
            ref.current.currentTime = ((e.clientX - r.left) / r.width) * dur;
          }}
        >
          <div
            style={{
              height: '100%',
              background: '#3b82f6',
              borderRadius: 3,
              width: `${dur ? (cur / dur) * 100 : 0}%`,
              transition: 'width 0.1s linear',
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.64rem',
            color: 'rgba(255,255,255,0.45)',
            marginTop: 3,
          }}
        >
          <span>{fmt(cur)}</span>
          <span>{fmt(dur)}</span>
        </div>
      </div>
      <button
        type="button"
        onClick={toggleRate}
        style={{
          background:
            rate > 1 ? 'rgba(59, 130, 246,0.2)' : 'rgba(255,255,255,0.08)',
          border:
            '1px solid ' +
            (rate > 1 ? 'rgba(59, 130, 246,0.4)' : 'rgba(255,255,255,0.12)'),
          borderRadius: 6,
          padding: '2px 7px',
          color: rate > 1 ? '#3b82f6' : 'rgba(255,255,255,0.7)',
          fontSize: '0.7rem',
          fontWeight: 700,
          cursor: 'pointer',
        }}
        title="Velocidade do áudio"
      >
        {rate}x
      </button>
      <Volume2 size={13} color="rgba(255,255,255,0.4)" />
    </div>
  );
}

export function DateSep({ label }: { label: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0.75rem 0',
        gap: '0.75rem',
      }}
    >
      <div
        style={{ height: 1, flex: 1, background: 'rgba(255,255,255,0.06)' }}
      />
      <span
        style={{
          fontSize: '0.7rem',
          color: 'rgba(255,255,255,0.45)',
          background: '#182229',
          padding: '3px 14px',
          borderRadius: 12,
          border: '1px solid rgba(255,255,255,0.08)',
          whiteSpace: 'nowrap',
          fontWeight: 600,
        }}
      >
        {label}
      </span>
      <div
        style={{ height: 1, flex: 1, background: 'rgba(255,255,255,0.06)' }}
      />
    </div>
  );
}

export function ChatListSkeleton() {
  return (
    <>
      {Array.from({ length: 7 }).map((_, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.75rem 1rem',
            borderBottom: '1px solid rgba(255,255,255,0.02)',
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.05)',
              flexShrink: 0,
              animation: 'wa-pulse 1.6s ease-in-out infinite',
            }}
          />
          <div style={{ flex: 1 }}>
            <div
              style={{
                height: 12,
                background: 'rgba(255,255,255,0.05)',
                borderRadius: 6,
                width: `${50 + ((i * 13) % 35)}%`,
                marginBottom: 8,
                animation: 'wa-pulse 1.6s ease-in-out infinite',
              }}
            />
            <div
              style={{
                height: 10,
                background: 'rgba(255,255,255,0.03)',
                borderRadius: 6,
                width: `${65 + ((i * 7) % 25)}%`,
                animation: 'wa-pulse 1.6s ease-in-out 0.4s infinite',
              }}
            />
          </div>
        </div>
      ))}
    </>
  );
}

export function MessageStatusIcon({ msg }: { msg: Message }) {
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
