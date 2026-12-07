'use client';

import React from 'react';
import { X } from 'lucide-react';
import { Avatar } from './ChatPrimitives';
import { CHAT_COLORS } from './chat-styles';
import { fmtTime, type StatusContact } from './chat-types';

export function StatusStoryViewer({
  contact,
  currentStoryIndex,
  onPrev,
  onNext,
  onClose,
}: {
  contact: StatusContact;
  currentStoryIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const C = CHAT_COLORS;
  const activeStory = contact.statuses[currentStoryIndex];
  if (!activeStory) return null;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        justifyContent: 'space-between',
        padding: '1.25rem',
      }}
    >
      <div style={{ display: 'flex', gap: 4, width: '100%', marginBottom: 12 }}>
        {contact.statuses.map((s, idx) => (
          <div
            key={s.id}
            style={{
              flex: 1,
              height: 3,
              borderRadius: 1.5,
              background:
                idx <= currentStoryIndex ? C.green : 'rgba(255,255,255,0.2)',
            }}
          />
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: 'white',
          marginBottom: '1.5rem',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar
            name={contact.senderName}
            src={contact.profilePicUrl}
            size={34}
          />
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>
              {contact.senderName}
            </div>
            <div
              style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.45)' }}
            >
              {fmtTime(new Date(activeStory.createdAt).getTime() / 1000)}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'rgba(255,255,255,0.4)',
          }}
        >
          <X size={18} />
        </button>
      </div>

      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 0,
          position: 'relative',
        }}
      >
        {activeStory.mediaType === 'text' && (
          <div
            style={{
              width: '100%',
              height: '100%',
              maxHeight: '340px',
              borderRadius: 12,
              background: 'linear-gradient(135deg, #009688, #00796b)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2rem',
              textAlign: 'center',
              color: 'white',
              fontSize: '1.25rem',
              fontWeight: 600,
              overflowY: 'auto',
            }}
          >
            {activeStory.content}
          </div>
        )}

        {activeStory.mediaType === 'image' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              width: '100%',
              position: 'relative',
            }}
          >
            <img
              src={activeStory.mediaUrl}
              alt="Status"
              style={{
                maxWidth: '100%',
                maxHeight: '310px',
                objectFit: 'contain',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            />
            {activeStory.content && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 10,
                  left: 10,
                  right: 10,
                  background: 'rgba(0,0,0,0.6)',
                  padding: '6px 12px',
                  borderRadius: 8,
                  color: 'white',
                  fontSize: '0.81rem',
                  textAlign: 'center',
                  backdropFilter: 'blur(4px)',
                  border: '1px solid rgba(255,255,255,0.05)',
                }}
              >
                {activeStory.content}
              </div>
            )}
          </div>
        )}

        {activeStory.mediaType === 'video' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              width: '100%',
              position: 'relative',
            }}
          >
            <video
              src={activeStory.mediaUrl}
              controls
              autoPlay
              style={{
                maxWidth: '100%',
                maxHeight: '310px',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.06)',
                background: '#000',
              }}
            />
            {activeStory.content && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 10,
                  left: 10,
                  right: 10,
                  background: 'rgba(0,0,0,0.6)',
                  padding: '6px 12px',
                  borderRadius: 8,
                  color: 'white',
                  fontSize: '0.81rem',
                  textAlign: 'center',
                  backdropFilter: 'blur(4px)',
                  border: '1px solid rgba(255,255,255,0.05)',
                }}
              >
                {activeStory.content}
              </div>
            )}
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: '1.5rem',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          disabled={currentStoryIndex === 0}
          onClick={onPrev}
          style={{
            padding: '0.45rem 1rem',
            borderRadius: 6,
            border: 'none',
            background: 'rgba(255,255,255,0.06)',
            color: 'white',
            fontSize: '0.78rem',
            fontWeight: 600,
            cursor: currentStoryIndex === 0 ? 'default' : 'pointer',
            opacity: currentStoryIndex === 0 ? 0.3 : 1,
          }}
        >
          Anterior
        </button>
        {currentStoryIndex < contact.statuses.length - 1 ? (
          <button
            type="button"
            onClick={onNext}
            style={{
              padding: '0.45rem 1rem',
              borderRadius: 6,
              border: 'none',
              background: C.green,
              color: '#101114',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Próximo
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '0.45rem 1rem',
              borderRadius: 6,
              border: 'none',
              background: 'rgba(255,255,255,0.06)',
              color: 'white',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Fechar
          </button>
        )}
      </div>
    </div>
  );
}
