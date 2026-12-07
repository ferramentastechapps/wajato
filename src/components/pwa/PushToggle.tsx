'use client';

import React, { useEffect, useState } from 'react';
import { BellOff, BellRing } from 'lucide-react';
import { logger } from '@/lib/logger';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function unsubscribeDevice(existing: PushSubscription): Promise<void> {
  await fetch('/api/push/subscribe', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: existing.endpoint }),
  }).catch(() => {});
  await existing.unsubscribe();
}

async function subscribeDevice(
  reg: ServiceWorkerRegistration
): Promise<boolean> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return false;

  const res = await fetch('/api/push/subscribe');
  if (!res.ok) return false;

  const { publicKey } = await res.json();
  if (!publicKey) {
    alert(
      'As notificações ainda não foram configuradas no servidor (faltam as chaves VAPID no .env).'
    );
    return false;
  }

  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  });

  const postRes = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sub),
  });
  if (postRes.ok) return true;

  await sub.unsubscribe().catch(() => {});
  return false;
}

export default function PushToggle() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      return;
    }
    setSupported(true);

    navigator.serviceWorker.register('/sw.js').catch(() => {});
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setEnabled(!!sub))
      .catch(() => {});
  }, []);

  if (!supported) return null;

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await unsubscribeDevice(existing);
        setEnabled(false);
        return;
      }
      if (await subscribeDevice(reg)) {
        setEnabled(true);
      }
    } catch (err) {
      logger.error('Erro ao alternar notificações push', {
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={toggle}
      className="theme-toggle"
      disabled={busy}
      title={
        enabled
          ? 'Notificações ativadas neste aparelho (clique para desativar)'
          : 'Ativar notificações neste aparelho'
      }
      aria-label="Alternar notificações neste aparelho"
      style={enabled ? { color: 'var(--primary)' } : undefined}
    >
      {enabled ? <BellRing size={18} /> : <BellOff size={18} />}
    </button>
  );
}
