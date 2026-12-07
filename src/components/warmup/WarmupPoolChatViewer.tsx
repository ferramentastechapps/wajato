'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  WarmupPoolChatData,
  WarmupPoolChatHeader,
} from '@/components/warmup/WarmupPoolChatHeader';

interface Props {
  poolId: string;
  onClose: () => void;
  onStatusChange?: () => void;
}

interface PoolChatLog {
  id: string;
  fromInstance: string;
  toInstance: string;
  message: string;
  messageType: string;
  status: string;
  createdAt: string;
}

const MESSAGE_TYPE_ICONS: Record<string, string> = {
  TEXT: '',
  EMOJI: '😊',
  REACTION: '👍',
  STICKER: '🎭',
  AUDIO: '🎤',
};

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

export default function WarmupPoolChatViewer({
  poolId,
  onClose,
  onStatusChange,
}: Props) {
  const [logs, setLogs] = useState<PoolChatLog[]>([]);
  const [pool, setPool] = useState<WarmupPoolChatData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const fetchData = async () => {
    try {
      const [logsRes, poolRes] = await Promise.all([
        fetch(`/api/warmup/pools/${poolId}`),
        fetch('/api/warmup/pools'),
      ]);

      if (logsRes.ok) {
        const poolDetail = await logsRes.json();
        setLogs(poolDetail.logs || []);
      }

      if (poolRes.ok) {
        const all = await poolRes.json();
        const found = all.find((p: WarmupPoolChatData) => p.id === poolId);
        if (found) setPool(found);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 6000);
    return () => clearInterval(interval);
  }, [poolId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleAction = async (action: 'pause' | 'resume' | 'stop') => {
    if (
      !confirm(
        `Confirmar: ${action === 'pause' ? 'pausar' : action === 'resume' ? 'retomar' : 'encerrar'} grupo?`
      )
    ) {
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch(`/api/warmup/pools/${poolId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await fetchData();
        onStatusChange?.();
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        'Remover grupo permanentemente? Todos os logs do pool serão apagados.'
      )
    )
      return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/warmup/pools/${poolId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        onStatusChange?.();
        onClose();
      }
    } finally {
      setActionLoading(false);
    }
  };

  const groupedLogs: { date: string; messages: PoolChatLog[] }[] = [];
  for (const log of logs) {
    const date = new Date(log.createdAt).toLocaleDateString('pt-BR');
    const last = groupedLogs[groupedLogs.length - 1];
    if (!last || last.date !== date) {
      groupedLogs.push({ date, messages: [log] });
    } else {
      last.messages.push(log);
    }
  }

  return (
    <div className="modal-overlay">
      <div
        className="modal-content"
        style={{
          maxWidth: '600px',
          height: '88vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
        }}
      >
        <WarmupPoolChatHeader
          pool={pool}
          loading={loading}
          actionLoading={actionLoading}
          onAction={handleAction}
          onDelete={handleDelete}
          onClose={onClose}
        />

        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            backgroundColor: '#f1f5f9',
            padding: '1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          {logs.length === 0 && !loading ? (
            <div
              style={{
                textAlign: 'center',
                padding: '3rem 1rem',
                color: '#475569',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <span style={{ fontSize: '2.5rem' }}>👥</span>
              <strong>Aguardando conversas no pool</strong>
              <span style={{ fontSize: '0.85rem' }}>
                Os chips participantes conversarão de forma cruzada em breve.
              </span>
            </div>
          ) : (
            groupedLogs.map((group) => (
              <React.Fragment key={group.date}>
                <div style={{ textAlign: 'center', margin: '0.5rem 0' }}>
                  <span
                    style={{
                      background: 'rgba(71,85,105,0.2)',
                      color: '#475569',
                      padding: '2px 10px',
                      borderRadius: '8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                    }}
                  >
                    {group.date}
                  </span>
                </div>

                {group.messages.map((log) => {
                  const typeIcon = MESSAGE_TYPE_ICONS[log.messageType] || '';

                  return (
                    <div
                      key={log.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        background: '#ffffff',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        borderLeft: '4px solid #3b82f6',
                        maxWidth: '90%',
                        alignSelf: 'flex-start',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: '#1e3a8a',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span>{log.fromInstance}</span>
                        <span style={{ color: '#94a3b8' }}>➔</span>
                        <span style={{ color: '#0f766e' }}>
                          {log.toInstance}
                        </span>
                        {typeIcon && (
                          <span style={{ marginLeft: 4 }}>{typeIcon}</span>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: '0.88rem',
                          color: '#334155',
                          lineHeight: 1.4,
                        }}
                      >
                        {log.message}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'flex-end',
                          alignItems: 'center',
                          gap: '4px',
                          marginTop: '4px',
                          fontSize: '0.62rem',
                          color: '#94a3b8',
                        }}
                      >
                        <span>{formatTime(log.createdAt)}</span>
                        <span
                          style={{
                            color:
                              log.status === 'SENT' ? '#10b981' : '#ef4444',
                          }}
                        >
                          {log.status === 'SENT' ? '✓✓' : '✗'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </React.Fragment>
            ))
          )}
          <div ref={endRef} />
        </div>
      </div>
    </div>
  );
}
