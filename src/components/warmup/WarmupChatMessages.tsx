import React from 'react';
import {
  WARMUP_MESSAGE_TYPE_ICONS,
  WarmupAvatar,
  WarmupChatLog,
  WarmupContactInfo,
} from '@/components/warmup/WarmupChatPrimitives';

interface WarmupChatMessagesProps {
  groupedLogs: { date: string; messages: WarmupChatLog[] }[];
  loading: boolean;
  hasLogs: boolean;
  sourceInstance: string;
  contactInfo: WarmupContactInfo | null;
  endRef: React.RefObject<HTMLDivElement | null>;
}

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

export function WarmupChatMessages({
  groupedLogs,
  loading,
  hasLogs,
  sourceInstance,
  contactInfo,
  endRef,
}: WarmupChatMessagesProps) {
  return (
    <div
      style={{
        flex: 1,
        overflowY: 'auto',
        backgroundColor: '#e5ddd5',
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect width='400' height='400' fill='%23e5ddd5'/%3E%3C/svg%3E")`,
        padding: '0.75rem 1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
      }}
    >
      {!hasLogs && !loading ? (
        <div
          style={{
            textAlign: 'center',
            padding: '3rem 1rem',
            color: '#667781',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <span style={{ fontSize: '2.5rem' }}>🔥</span>
          <strong>Aguardando primeiras mensagens</strong>
          <span style={{ fontSize: '0.85rem' }}>
            O Worker iniciará em breve. Aguarde...
          </span>
        </div>
      ) : (
        groupedLogs.map((group) => (
          <React.Fragment key={group.date}>
            <div style={{ textAlign: 'center', margin: '0.75rem 0 0.25rem' }}>
              <span
                style={{
                  background: 'rgba(11,20,26,0.3)',
                  color: 'white',
                  padding: '2px 12px',
                  borderRadius: '8px',
                  fontSize: '0.72rem',
                }}
              >
                {group.date}
              </span>
            </div>

            {group.messages.map((log, idx) => {
              const isSent = log.fromInstance === sourceInstance;
              const typeIcon = WARMUP_MESSAGE_TYPE_ICONS[log.messageType] || '';
              const prevLog = group.messages[idx - 1];
              const showAvatar =
                !isSent &&
                (!prevLog || prevLog.fromInstance === sourceInstance);
              const senderName = isSent
                ? contactInfo?.name || sourceInstance
                : log.senderName ||
                  contactInfo?.name ||
                  contactInfo?.pushName ||
                  log.fromInstance;

              return (
                <div
                  key={log.id}
                  style={{
                    display: 'flex',
                    justifyContent: isSent ? 'flex-end' : 'flex-start',
                    alignItems: 'flex-end',
                    gap: '6px',
                    marginBottom: '2px',
                  }}
                >
                  {!isSent && (
                    <div
                      style={{
                        width: 28,
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'flex-end',
                      }}
                    >
                      {showAvatar ? (
                        <WarmupAvatar
                          src={contactInfo?.profilePicUrl}
                          name={senderName}
                          size={28}
                        />
                      ) : (
                        <div style={{ width: 28 }} />
                      )}
                    </div>
                  )}

                  <div
                    style={{
                      background: isSent ? '#dcf8c6' : '#ffffff',
                      padding: '6px 10px 4px',
                      borderRadius: isSent
                        ? '12px 2px 12px 12px'
                        : '2px 12px 12px 12px',
                      maxWidth: '75%',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
                      position: 'relative',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        color: isSent ? '#075e54' : '#7c5b96',
                        marginBottom: '2px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      {typeIcon && log.messageType !== 'REACTION' && (
                        <span>{typeIcon}</span>
                      )}
                      <span>{isSent ? log.fromInstance : senderName}</span>
                    </div>

                    <div
                      style={{
                        fontSize: '0.88rem',
                        color: '#303030',
                        lineHeight: 1.45,
                        wordBreak: 'break-word',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {log.message}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        gap: '3px',
                        marginTop: '2px',
                      }}
                    >
                      <span style={{ fontSize: '0.62rem', color: '#667781' }}>
                        {formatTime(log.createdAt)}
                      </span>
                      {isSent ? (
                        <span
                          style={{
                            fontSize: '0.65rem',
                            color:
                              log.status === 'SENT'
                                ? '#667781'
                                : log.status === 'FAILED'
                                  ? '#ef4444'
                                  : '#53bdeb',
                          }}
                        >
                          {log.status === 'SENT'
                            ? '✓✓'
                            : log.status === 'FAILED'
                              ? '✗'
                              : '✓'}
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: '0.62rem',
                            color: '#10b981',
                            fontWeight: 700,
                          }}
                        >
                          ↩
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </React.Fragment>
        ))
      )}
      <div ref={endRef} />
    </div>
  );
}
