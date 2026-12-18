import React from 'react';
import { Trash2, Folder, Tag, Activity } from 'lucide-react';
import type {
  SegmentEngagementLevel,
  SegmentFunnelPreset,
  SegmentGroupOption,
} from './CreateSegmentModal';

export interface SegmentItem {
  id: string;
  name: string;
  description: string | null;
  filters: {
    groupId?: string | null;
    tags?: string[];
    excludedTags?: string[];
    engagement?: SegmentEngagementLevel;
    funnelPreset?: SegmentFunnelPreset;
    stageIds?: string[];
    excludeActiveSubscribers?: boolean;
  };
  createdAt: string;
}

function getFunnelPresetLabel(preset?: string): string | null {
  switch (preset) {
    case 'TRIAL_EXPIRED':
    case 'RECOVERY':
      return 'Recuperação (Testes vencidos)';
    case 'TRIAL_ACTIVE':
      return 'Em teste ativo';
    case 'REPLIED_NO_TRIAL':
      return 'Responderam sem gerar teste';
    case 'SENT_NO_REPLY':
      return 'Receberam e não responderam';
    default:
      return null;
  }
}

function getEngagementLabel(lvl?: string): string {
  switch (lvl) {
    case 'READ':
      return 'Mensagem lida';
    case 'DELIVERED':
      return 'Mensagem entregue ou lida';
    case 'UNENGAGED':
      return 'Não engajado (sem leituras/entregas)';
    default:
      return 'Qualquer histórico';
  }
}

interface SegmentCardsGridProps {
  segments: SegmentItem[];
  groups: SegmentGroupOption[];
  onDeleteSegment: (id: string) => void;
}

export function SegmentCardsGrid({
  segments,
  groups,
  onDeleteSegment,
}: SegmentCardsGridProps) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
        gap: '1.5rem',
      }}
    >
      {segments.map((seg) => {
        const f =
          typeof seg.filters === 'string'
            ? JSON.parse(seg.filters)
            : seg.filters;

        return (
          <div
            key={seg.id}
            className="card-glass"
            style={{
              padding: '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <h3
                style={{
                  fontSize: '1.1rem',
                  fontWeight: 600,
                  margin: '0 0 0.5rem 0',
                }}
              >
                {seg.name}
              </h3>
              <p
                style={{
                  fontSize: '0.8rem',
                  color: '#9ca3af',
                  minHeight: '36px',
                  margin: '0 0 1rem 0',
                }}
              >
                {seg.description || (
                  <span style={{ fontStyle: 'italic', color: '#4b5563' }}>
                    Sem descrição
                  </span>
                )}
              </p>

              <div
                style={{
                  borderTop: '1px solid var(--border)',
                  paddingTop: '0.75rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                  fontSize: '0.8rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    color: '#d1d5db',
                  }}
                >
                  <Folder size={14} style={{ color: 'var(--primary)' }} />
                  <span>
                    Grupo:{' '}
                    {f.groupId
                      ? groups.find((g) => g.id === f.groupId)?.name ||
                        'Carregando...'
                      : 'Qualquer Grupo'}
                  </span>
                </div>

                {f.tags && f.tags.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      color: '#d1d5db',
                    }}
                  >
                    <Tag
                      size={14}
                      style={{ color: '#10b981', marginTop: '2px' }}
                    />
                    <div>
                      <span>Tags inclusas:</span>
                      <div
                        style={{
                          display: 'flex',
                          gap: '0.25rem',
                          flexWrap: 'wrap',
                          marginTop: '0.25rem',
                        }}
                      >
                        {f.tags.map((t: string) => (
                          <span
                            key={t}
                            style={{
                              fontSize: '0.7rem',
                              padding: '0.05rem 0.35rem',
                              backgroundColor: 'rgba(16,185,129,0.1)',
                              color: '#10b981',
                              borderRadius: '4px',
                            }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {f.excludedTags && f.excludedTags.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      color: '#d1d5db',
                    }}
                  >
                    <Tag
                      size={14}
                      style={{ color: '#ef4444', marginTop: '2px' }}
                    />
                    <div>
                      <span>Blacklist (excluir):</span>
                      <div
                        style={{
                          display: 'flex',
                          gap: '0.25rem',
                          flexWrap: 'wrap',
                          marginTop: '0.25rem',
                        }}
                      >
                        {f.excludedTags.map((t: string) => (
                          <span
                            key={t}
                            style={{
                              fontSize: '0.7rem',
                              padding: '0.05rem 0.35rem',
                              backgroundColor: 'rgba(239,68,68,0.1)',
                              color: '#ef4444',
                              borderRadius: '4px',
                            }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    color: '#d1d5db',
                  }}
                >
                  <Activity size={14} style={{ color: '#3b82f6' }} />
                  <span>Engajamento: {getEngagementLabel(f.engagement)}</span>
                </div>

                {getFunnelPresetLabel(f.funnelPreset) && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      color: '#fb923c',
                    }}
                  >
                    <Activity size={14} style={{ color: '#f97316' }} />
                    <span>Funil: {getFunnelPresetLabel(f.funnelPreset)}</span>
                  </div>
                )}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                marginTop: '1.5rem',
                borderTop: '1px solid var(--border)',
                paddingTop: '0.75rem',
              }}
            >
              <button
                onClick={() => onDeleteSegment(seg.id)}
                className="btn"
                style={{
                  padding: '0.35rem 0.75rem',
                  backgroundColor: 'rgba(239,68,68,0.1)',
                  color: '#ef4444',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                }}
              >
                <Trash2 size={14} />
                Excluir
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
