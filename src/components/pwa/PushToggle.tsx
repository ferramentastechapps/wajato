'use client';

import React, { useEffect, useState } from 'react';
import { BellRing, BellOff } from 'lucide-react';

/**
 * Botão "notificações neste aparelho" (Web Push do PWA).
 *
 * - Ao montar, registra o service worker (/sw.js) — é isso que permite
 *   instalar o painel na tela inicial — e lê se este aparelho já está
 *   inscrito.
 * - Ao clicar: pede a permissão do navegador do jeito padrão e inscreve o
 *   aparelho (POST /api/push/subscribe); se já estiver inscrito, desinscreve.
 * - Sem suporte (navegador antigo ou iOS sem instalar o PWA), não renderiza.
 */

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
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
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        }).catch(() => {});
        await existing.unsubscribe();
        setEnabled(false);
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return;

      const res = await fetch('/api/push/subscribe');
      if (!res.ok) return;
      const { publicKey } = await res.json();
      if (!publicKey) {
        alert(
          'As notificações ainda não foram configuradas no servidor (faltam as chaves VAPID no .env).'
        );
        return;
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
      if (postRes.ok) {
        setEnabled(true);
      } else {
        await sub.unsubscribe().catch(() => {});
      }
    } catch (err) {
      console.error('Erro ao alternar notificações push:', err);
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
