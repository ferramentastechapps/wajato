'use client';

import React, { useEffect, useState } from 'react';
import { CircleDot } from 'lucide-react';
import { StatusFeedSidebar } from './StatusFeedSidebar';
import { StatusPublisherForm } from './StatusPublisherForm';
import { StatusStoryViewer } from './StatusStoryViewer';
import { CHAT_COLORS } from './chat-styles';
import type { StatusContact, WhatsAppInstance } from './chat-types';

interface StatusModalProps {
  selInstance: string;
  instances: WhatsAppInstance[];
  onClose: () => void;
}

export function StatusModal({
  selInstance,
  instances,
  onClose,
}: StatusModalProps) {
  const C = CHAT_COLORS;
  const [statusesList, setStatusesList] = useState<StatusContact[]>([]);
  const [loadingStatuses, setLoadingStatuses] = useState(false);
  const [selectedContactJid, setSelectedContactJid] = useState<string | null>(
    null
  );
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0);

  const activeInst =
    selInstance !== 'all' ? selInstance : instances[0]?.name || '';

  const fetchStatuses = async () => {
    if (!activeInst) return;
    try {
      setLoadingStatuses(true);
      const res = await fetch(`/api/chat/status?instanceName=${activeInst}`);
      if (res.ok) setStatusesList(await res.json());
    } catch (err) {
      console.error('Erro ao buscar statuses:', err);
    } finally {
      setLoadingStatuses(false);
    }
  };

  useEffect(() => {
    fetchStatuses();
    setSelectedContactJid(null);
    setCurrentStoryIndex(0);
  }, [selInstance]);

  const selectedContact =
    selectedContactJid && selectedContactJid !== 'me'
      ? statusesList.find((c) => c.senderJid === selectedContactJid)
      : undefined;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(11, 20, 26, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        backdropFilter: 'blur(8px)',
      }}
      onClick={onClose}
    >
      <div
        className="wa-status-modal"
        style={{
          width: '820px',
          height: '560px',
          background: '#1C1E21',
          borderRadius: 16,
          border: '1px solid rgba(255,255,255,0.08)',
          display: 'grid',
          gridTemplateColumns: '320px 1fr',
          overflow: 'hidden',
          boxShadow: '0 24px 48px rgba(0,0,0,0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <StatusFeedSidebar
          statusesList={statusesList}
          loadingStatuses={loadingStatuses}
          selectedContactJid={selectedContactJid}
          onSelectMe={() => setSelectedContactJid('me')}
          onSelectContact={(jid) => {
            setSelectedContactJid(jid);
            setCurrentStoryIndex(0);
          }}
          onClose={onClose}
        />

        <div
          style={{
            background: '#101114',
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            position: 'relative',
          }}
        >
          {selectedContactJid === 'me' && (
            <StatusPublisherForm
              activeInst={activeInst}
              onCancel={() => setSelectedContactJid(null)}
              onPublished={() => {
                fetchStatuses();
                setSelectedContactJid(null);
              }}
            />
          )}

          {selectedContact && (
            <StatusStoryViewer
              contact={selectedContact}
              currentStoryIndex={currentStoryIndex}
              onPrev={() => setCurrentStoryIndex((i) => i - 1)}
              onNext={() => setCurrentStoryIndex((i) => i + 1)}
              onClose={() => setSelectedContactJid(null)}
            />
          )}

          {!selectedContactJid && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                gap: '1rem',
                color: 'rgba(255,255,255,0.3)',
                padding: '2rem',
                textAlign: 'center',
              }}
            >
              <CircleDot size={44} style={{ color: C.green }} />
              <div
                style={{ fontSize: '0.86rem', fontWeight: 600, color: 'white' }}
              >
                Nenhum Status Selecionado
              </div>
              <div
                style={{
                  fontSize: '0.74rem',
                  color: 'rgba(255,255,255,0.35)',
                  maxWidth: '240px',
                }}
              >
                Clique em um contato na barra lateral ou em &quot;Meu
                Status&quot; para postar uma atualização.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
