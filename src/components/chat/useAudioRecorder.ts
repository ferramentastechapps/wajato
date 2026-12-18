'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

function pickSupportedAudioMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/ogg;codecs=opus',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

export function formatRecordingDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface AudioRecorderControls {
  isRecording: boolean;
  recordingSeconds: number;
  recordedBlob: Blob | null;
  recordedUrl: string;
  sendingAudio: boolean;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  cancelRecording: () => void;
  sendAudio: (uploadAndSend: (blob: Blob) => Promise<void>) => Promise<void>;
}

export function useAudioRecorder(
  chatId?: string | null
): AudioRecorderControls {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState('');
  const [sendingAudio, setSendingAudio] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const discardOnStopRef = useRef(false);
  const pendingSendRef = useRef<((blob: Blob) => void) | null>(null);

  const cleanupStreamAndTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
  }, []);

  const clearPreview = useCallback(() => {
    setRecordedBlob(null);
    setRecordedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
  }, []);

  const cancelRecording = useCallback(() => {
    discardOnStopRef.current = true;
    pendingSendRef.current = null;
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore stop errors
      }
    }
    recorderRef.current = null;
    cleanupStreamAndTimer();
    setIsRecording(false);
    setRecordingSeconds(0);
    clearPreview();
  }, [cleanupStreamAndTimer, clearPreview]);

  useEffect(() => {
    cancelRecording();
  }, [chatId, cancelRecording]);

  useEffect(() => {
    return () => {
      cleanupStreamAndTimer();
    };
  }, [cleanupStreamAndTimer]);

  const startRecording = useCallback(async () => {
    if (isRecording || sendingAudio) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      alert(
        'Gravação de áudio não suportada neste navegador ou contexto (requer HTTPS ou localhost).'
      );
      return;
    }

    clearPreview();
    discardOnStopRef.current = false;
    pendingSendRef.current = null;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        cleanupStreamAndTimer();
        setIsRecording(false);
        const outMime =
          recorder.mimeType || mimeType || 'audio/webm;codecs=opus';
        const blob = new Blob(chunksRef.current, { type: outMime });
        chunksRef.current = [];
        recorderRef.current = null;

        if (discardOnStopRef.current || blob.size === 0) {
          discardOnStopRef.current = false;
          pendingSendRef.current = null;
          return;
        }

        const immediateSend = pendingSendRef.current;
        pendingSendRef.current = null;
        if (immediateSend) {
          immediateSend(blob);
          return;
        }

        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setRecordingSeconds(0);
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      cleanupStreamAndTimer();
      setIsRecording(false);
      alert(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Permissão de microfone negada. Libere o acesso ao microfone no navegador.'
          : 'Não foi possível iniciar a gravação de áudio.'
      );
    }
  }, [cleanupStreamAndTimer, clearPreview, isRecording, sendingAudio]);

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  }, []);

  const sendAudio = useCallback(
    async (uploadAndSend: (blob: Blob) => Promise<void>) => {
      if (sendingAudio) return;

      let blobToSend = recordedBlob;
      if (!blobToSend && recorderRef.current?.state !== 'inactive') {
        blobToSend = await new Promise<Blob | null>((resolve) => {
          pendingSendRef.current = (b) => resolve(b);
          recorderRef.current?.stop();
        });
      }
      if (!blobToSend || blobToSend.size === 0) return;

      setSendingAudio(true);
      try {
        await uploadAndSend(blobToSend);
        clearPreview();
        setRecordingSeconds(0);
      } finally {
        setSendingAudio(false);
      }
    },
    [clearPreview, recordedBlob, sendingAudio]
  );

  return {
    isRecording,
    recordingSeconds,
    recordedBlob,
    recordedUrl,
    sendingAudio,
    startRecording,
    stopRecording,
    cancelRecording,
    sendAudio,
  };
}
