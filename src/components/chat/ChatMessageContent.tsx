'use client';

import React from 'react';
import { Download, ExternalLink, FileText } from 'lucide-react';
import { extractReactionEmoji } from '@/lib/chatbot/reactions';
import { ChatContactCard, ChatContactsArrayCard } from './ChatContactCard';
import { AudioPlayer } from './ChatPrimitives';
import { unwrapViewOnce, type LightboxMedia, type Message } from './chat-types';

function renderTextWithLinks(text: string) {
  const urlRegex = /(https?:\/\/[^\s]+)/gi;
  return text.split(urlRegex).map((part, i) =>
    part.match(urlRegex) ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          color: '#53bdeb',
          textDecoration: 'underline',
          wordBreak: 'break-all',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {part}
      </a>
    ) : (
      part
    )
  );
}

export function ChatMessageContent({
  msg,
  mediaUrl,
  onOpenLightbox,
  onOpenDirectChat,
}: {
  msg: Message;
  mediaUrl: (msg: Message) => string;
  onOpenLightbox: (media: LightboxMedia) => void;
  onOpenDirectChat: (phone: string, name: string) => void;
}) {
  const { messageObj, isViewOnce } = unwrapViewOnce(msg.message);
  const txt =
    messageObj?.conversation ||
    messageObj?.extendedTextMessage?.text ||
    msg.text ||
    '';

  const reactionEmoji =
    messageObj?.reactionMessage?.text?.trim() ||
    (txt ? extractReactionEmoji(txt) : null);

  if (messageObj?.reactionMessage || reactionEmoji) {
    return (
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          background: 'rgba(255,255,255,0.06)',
          padding: '4px 10px',
          borderRadius: 12,
          fontSize: '0.82rem',
          color: 'rgba(255,255,255,0.85)',
        }}
      >
        {reactionEmoji ? (
          <>
            <span style={{ fontSize: '1.05rem', lineHeight: 1 }}>
              {reactionEmoji}
            </span>
            <span
              style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.74rem' }}
            >
              Reagiu à mensagem
            </span>
          </>
        ) : (
          <span
            style={{
              color: 'rgba(255,255,255,0.45)',
              fontStyle: 'italic',
              fontSize: '0.76rem',
            }}
          >
            Reação removida
          </span>
        )}
      </div>
    );
  }

  if (txt && !messageObj?.imageMessage && !messageObj?.videoMessage) {
    return (
      <div
        style={{
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          lineHeight: 1.45,
        }}
      >
        {isViewOnce && (
          <span style={{ color: '#ffb300', fontWeight: 600, marginRight: 5 }}>
            [Visualização Única]
          </span>
        )}
        {renderTextWithLinks(txt)}
      </div>
    );
  }

  if (messageObj?.imageMessage) {
    const url = mediaUrl(msg);
    const caption = messageObj.imageMessage.caption;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {isViewOnce && (
          <div
            style={{
              color: '#ffb300',
              fontSize: '0.78rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            👁️ Foto de Visualização Única (Salva)
          </div>
        )}
        <div
          style={{
            position: 'relative',
            cursor: 'pointer',
            overflow: 'hidden',
            borderRadius: 8,
          }}
          onClick={() => onOpenLightbox({ url, caption, type: 'image' })}
        >
          <img
            src={url}
            alt="Imagem"
            loading="lazy"
            style={{
              borderRadius: 8,
              maxWidth: '100%',
              maxHeight: 280,
              objectFit: 'cover',
              display: 'block',
              border: '1px solid rgba(255,255,255,0.05)',
              transition: 'transform 0.15s',
            }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.transform = 'scale(1.02)')
            }
            onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 6,
              right: 6,
              background: 'rgba(0,0,0,0.65)',
              borderRadius: 6,
              padding: '2px 6px',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.65rem',
              color: 'white',
              backdropFilter: 'blur(4px)',
            }}
          >
            <ExternalLink size={10} /> Ampliar
          </div>
        </div>
        {caption && (
          <div style={{ fontSize: '0.84rem', whiteSpace: 'pre-wrap' }}>
            {renderTextWithLinks(caption)}
          </div>
        )}
      </div>
    );
  }

  if (messageObj?.videoMessage) {
    const url = mediaUrl(msg);
    const caption = messageObj.videoMessage.caption;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {isViewOnce && (
          <div
            style={{
              color: '#ffb300',
              fontSize: '0.78rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            👁️ Vídeo de Visualização Única (Salvo)
          </div>
        )}
        <div
          style={{ position: 'relative', borderRadius: 8, overflow: 'hidden' }}
        >
          <video
            src={url}
            controls
            preload="metadata"
            style={{
              borderRadius: 8,
              maxWidth: '100%',
              maxHeight: 240,
              background: '#000',
              display: 'block',
            }}
          />
          <button
            type="button"
            onClick={() => onOpenLightbox({ url, caption, type: 'video' })}
            title="Expandir Vídeo"
            style={{
              position: 'absolute',
              top: 6,
              right: 6,
              background: 'rgba(0,0,0,0.65)',
              border: 'none',
              borderRadius: 6,
              padding: '4px 7px',
              color: 'white',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.65rem',
              backdropFilter: 'blur(4px)',
            }}
          >
            <ExternalLink size={11} /> Expandir
          </button>
        </div>
        {caption && (
          <div style={{ fontSize: '0.84rem', whiteSpace: 'pre-wrap' }}>
            {renderTextWithLinks(caption)}
          </div>
        )}
      </div>
    );
  }

  if (messageObj?.audioMessage) return <AudioPlayer src={mediaUrl(msg)} />;

  if (messageObj?.documentMessage) {
    const url = mediaUrl(msg);
    const name =
      messageObj.documentMessage.title ||
      messageObj.documentMessage.fileName ||
      'Documento';
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          background: 'rgba(255,255,255,0.06)',
          padding: '10px 14px',
          borderRadius: 8,
          minWidth: 210,
        }}
      >
        <FileText size={22} color="#3b82f6" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: '0.84rem',
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {name}
          </div>
          <div style={{ fontSize: '0.67rem', color: 'rgba(255,255,255,0.45)' }}>
            {messageObj.documentMessage.mimetype || 'documento'}
          </div>
        </div>
        <a
          href={url}
          download={name}
          style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            textDecoration: 'none',
          }}
        >
          <Download size={12} />
        </a>
      </div>
    );
  }

  if (messageObj?.contactMessage) {
    return (
      <ChatContactCard
        contact={messageObj.contactMessage}
        onOpenDirectChat={onOpenDirectChat}
      />
    );
  }

  if (messageObj?.contactsArrayMessage) {
    return (
      <ChatContactsArrayCard
        contacts={messageObj.contactsArrayMessage.contacts || []}
      />
    );
  }

  if (messageObj?.stickerMessage) {
    return (
      <img
        src={mediaUrl(msg)}
        alt="Sticker"
        style={{ width: 110, height: 110, objectFit: 'contain' }}
      />
    );
  }

  return (
    <div
      style={{
        color: 'rgba(255,255,255,0.32)',
        fontStyle: 'italic',
        fontSize: '0.78rem',
      }}
    >
      [Tipo não suportado]
    </div>
  );
}
