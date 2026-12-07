import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, MessageSquare } from 'lucide-react';
import { VariantStat } from '@/components/campaigns/campaign-detail-types';

export function CampaignVariantStatsCard({
  variantStats,
}: {
  variantStats: VariantStat[];
}) {
  const [expandedReplies, setExpandedReplies] = useState<
    Record<string, boolean>
  >({});
  const [replyVisibleCount, setReplyVisibleCount] = useState<
    Record<string, number>
  >({});

  if (variantStats.length === 0) return null;

  return (
    <div
      className="card-glass"
      style={{ marginBottom: '2rem', padding: '1.5rem' }}
    >
      <h3 style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>
        Desempenho por variação da mensagem
      </h3>
      <p style={{ fontSize: '0.8rem', color: '#9ca3af', marginBottom: '1rem' }}>
        Qual versão da mensagem gera mais respostas. Conta como resposta o
        contato responder em até 7 dias após o envio. Expanda uma variação para
        ler o que os contatos responderam.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {variantStats.map((s, i) => (
          <div
            key={i}
            style={{
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '1rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap',
                alignItems: 'flex-start',
              }}
            >
              <span
                style={{
                  fontSize: '0.875rem',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  flex: 1,
                  minWidth: '220px',
                }}
              >
                {s.legacy ? (
                  <em style={{ color: '#9ca3af' }}>{s.variantText}</em>
                ) : (
                  s.variantText
                )}
              </span>
              {i === 0 && s.replies > 0 && (
                <span className="badge badge-success">🏆 Mais respostas</span>
              )}
            </div>
            <div
              style={{
                display: 'flex',
                gap: '1.25rem',
                flexWrap: 'wrap',
                marginTop: '0.5rem',
                fontSize: '0.8rem',
                color: '#9ca3af',
              }}
            >
              <span>
                Enviadas: <strong style={{ color: '#e5e7eb' }}>{s.sent}</strong>
              </span>
              <span>
                Entregues:{' '}
                <strong style={{ color: '#e5e7eb' }}>{s.delivered}</strong>
              </span>
              <span>
                Lidas: <strong style={{ color: '#e5e7eb' }}>{s.read}</strong> (
                {(s.readRate * 100).toFixed(1)}%)
              </span>
              <span>
                Respostas:{' '}
                <strong style={{ color: '#3b82f6' }}>{s.replies}</strong> (
                {(s.replyRate * 100).toFixed(1)}%)
              </span>
            </div>
            {s.replies > 0 && s.replyDetails && s.replyDetails.length > 0 && (
              <div style={{ marginTop: '0.75rem' }}>
                <button
                  className="btn btn-secondary"
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                  onClick={() =>
                    setExpandedReplies((prev) => ({
                      ...prev,
                      [s.variantText]: !prev[s.variantText],
                    }))
                  }
                >
                  <MessageSquare size={14} />
                  {expandedReplies[s.variantText]
                    ? 'Ocultar respostas'
                    : `Ver respostas (${s.replyDetails.length})`}
                  <ChevronDown
                    size={14}
                    style={{
                      transform: expandedReplies[s.variantText]
                        ? 'rotate(180deg)'
                        : 'none',
                      transition: 'transform 0.2s',
                    }}
                  />
                </button>
                {expandedReplies[s.variantText] && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                      marginTop: '0.75rem',
                    }}
                  >
                    {s.replyDetails
                      .slice(0, replyVisibleCount[s.variantText] || 5)
                      .map((r, j) => (
                        <div
                          key={j}
                          style={{
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid var(--border)',
                            borderRadius: '10px',
                            padding: '0.75rem',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: '1rem',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                            }}
                          >
                            <span style={{ fontSize: '0.8rem' }}>
                              <strong>{r.contactName || r.phone}</strong>
                              {r.contactName && (
                                <span style={{ color: '#9ca3af' }}>
                                  {' '}
                                  · {r.phone}
                                </span>
                              )}
                              <span style={{ color: '#9ca3af' }}>
                                {' '}
                                ·{' '}
                                {new Date(r.repliedAt).toLocaleString('pt-BR', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </span>
                            <Link
                              href={`/chat?phone=${r.phone.replace(/\D/g, '')}`}
                              className="btn btn-secondary"
                              style={{
                                padding: '0.25rem 0.6rem',
                                fontSize: '0.7rem',
                              }}
                            >
                              Abrir conversa
                            </Link>
                          </div>
                          {r.text ? (
                            <p
                              style={{
                                fontSize: '0.85rem',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                marginTop: '0.4rem',
                                color: '#e5e7eb',
                              }}
                            >
                              {r.text}
                            </p>
                          ) : (
                            <p
                              style={{
                                fontSize: '0.85rem',
                                fontStyle: 'italic',
                                color: '#9ca3af',
                                marginTop: '0.4rem',
                              }}
                            >
                              Texto da resposta não encontrado no histórico
                              local.
                            </p>
                          )}
                        </div>
                      ))}
                    {s.replyDetails.length >
                      (replyVisibleCount[s.variantText] || 5) && (
                      <button
                        className="btn btn-secondary"
                        style={{
                          alignSelf: 'flex-start',
                          padding: '0.35rem 0.75rem',
                          fontSize: '0.75rem',
                        }}
                        onClick={() =>
                          setReplyVisibleCount((prev) => ({
                            ...prev,
                            [s.variantText]: (prev[s.variantText] || 5) + 10,
                          }))
                        }
                      >
                        Mostrar mais respostas (
                        {s.replyDetails.length -
                          (replyVisibleCount[s.variantText] || 5)}{' '}
                        restantes)
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
