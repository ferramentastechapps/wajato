'use client';

import React from 'react';
import { Loader2, Send, Square, Trash2 } from 'lucide-react';
import { CHAT_COLORS } from './chat-styles';
import {
  formatRecordingDuration,
  type AudioRecorderControls,
} from './useAudioRecorder';

export function AudioRecorderBar({
  recorder,
  onSendAudio,
}: {
  recorder: AudioRecorderControls;
  onSendAudio: () => void;
}) {
  const C = CHAT_COLORS;

  return (
    <div
      className="wa-composer"
      style={{
        padding: '0.55rem 1rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
      }}
    >
      <button
        type="button"
        onClick={recorder.cancelRecording}
        disabled={recorder.sendingAudio}
        title="Cancelar áudio"
        style={{
          background: 'rgba(239, 68, 68, 0.14)',
          border: '1px solid rgba(239, 68, 68, 0.35)',
          color: '#fca5a5',
          borderRadius: '50%',
          width: 34,
          height: 34,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: recorder.sendingAudio ? 'default' : 'pointer',
          flexShrink: 0,
        }}
      >
        <Trash2 size={16} />
      </button>

      {recorder.isRecording ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: C.input,
            padding: '0.45rem 0.9rem',
            borderRadius: 24,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: '50%',
              background: '#ef4444',
              boxShadow: '0 0 8px rgba(239,68,68,0.85)',
              flexShrink: 0,
            }}
          />
          <span
            style={{ fontSize: '0.84rem', fontWeight: 600, color: 'white' }}
          >
            Gravando áudio...{' '}
            {formatRecordingDuration(recorder.recordingSeconds)}
          </span>
          <button
            type="button"
            onClick={recorder.stopRecording}
            title="Parar para ouvir antes de enviar"
            style={{
              marginLeft: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '3px 9px',
              borderRadius: 12,
              border: '1px solid rgba(255,255,255,0.16)',
              background: 'rgba(255,255,255,0.07)',
              color: 'rgba(255,255,255,0.85)',
              fontSize: '0.73rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Square size={11} fill="currentColor" /> Ouvir
          </button>
        </div>
      ) : (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            minWidth: 0,
          }}
        >
          <audio
            src={recorder.recordedUrl}
            controls
            style={{ flex: 1, height: 34, minWidth: 0 }}
          />
        </div>
      )}

      <button
        type="button"
        onClick={onSendAudio}
        disabled={recorder.sendingAudio}
        title="Enviar áudio"
        style={{
          width: 38,
          height: 38,
          borderRadius: '50%',
          border: 'none',
          background: C.green,
          color: 'white',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: recorder.sendingAudio ? 'default' : 'pointer',
          opacity: recorder.sendingAudio ? 0.6 : 1,
          flexShrink: 0,
        }}
      >
        {recorder.sendingAudio ? (
          <Loader2 size={17} className="animate-spin" />
        ) : (
          <Send size={17} />
        )}
      </button>
    </div>
  );
}
