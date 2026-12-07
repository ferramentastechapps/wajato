import React from 'react';
import { Smartphone, Shuffle } from 'lucide-react';
import type { CampaignTemplateOption } from './campaigns-types';
import { CampaignPreviewEstimates } from './CampaignPreviewEstimates';

interface CampaignCreatePreviewPaneProps {
  templates: CampaignTemplateOption[];
  selectedTemplate?: CampaignTemplateOption;
  previewText: string;
  onRegeneratePreview: () => void;
  delayMin: number;
  delayMax: number;
  batchSize: number;
  riskColor: string;
  riskLabel: string;
  contactsCount: number;
  est: { min: string; max: string } | null;
}

export function CampaignCreatePreviewPane({
  templates,
  selectedTemplate,
  previewText,
  onRegeneratePreview,
  delayMin,
  delayMax,
  batchSize,
  riskColor,
  riskLabel,
  contactsCount,
  est,
}: CampaignCreatePreviewPaneProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        background: '#0b141a',
        borderRadius: '12px',
        border: '1px solid rgba(255,255,255,0.06)',
        overflow: 'hidden',
        maxHeight: '74vh',
        boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
      }}
    >
      <div
        style={{
          background: '#202c33',
          padding: '0.75rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(255,255,255,0.04)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <Smartphone size={18} color="#3b82f6" />
          <div>
            <div
              style={{ fontSize: '0.8rem', fontWeight: 700, color: 'white' }}
            >
              Visualização do Cliente
            </div>
            <div style={{ fontSize: '0.62rem', color: '#94a3b8' }}>
              Simulação em tempo real
            </div>
          </div>
        </div>
        {templates.length > 0 && (
          <button
            type="button"
            onClick={onRegeneratePreview}
            className="btn btn-secondary"
            style={{
              padding: '0.25rem 0.6rem',
              fontSize: '0.65rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
              background: 'rgba(255,255,255,0.06)',
            }}
            title="Sortear outra variação de texto"
          >
            <Shuffle size={11} />
            <span>Nova Variação</span>
          </button>
        )}
      </div>

      <div
        style={{
          flex: 1,
          padding: '1.2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          backgroundImage:
            'radial-gradient(circle,rgba(255,255,255,0.015) 1px,transparent 1px)',
          backgroundSize: '16px 16px',
          backgroundColor: '#0b141a',
          minHeight: '220px',
          maxHeight: '350px',
          overflowY: 'auto',
        }}
      >
        {!selectedTemplate ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: 'rgba(255,255,255,0.3)',
              fontSize: '0.75rem',
              textAlign: 'center',
              padding: '2rem',
            }}
          >
            Selecione um template de mensagem para ver a simulação da entrega
            aqui.
          </div>
        ) : (
          <>
            {selectedTemplate.enableHook && (
              <>
                <div
                  style={{
                    alignSelf: 'flex-start',
                    maxWidth: '92%',
                    background: '#005c4b',
                    color: 'white',
                    padding: '0.55rem 0.85rem',
                    borderRadius: '0 8px 8px 8px',
                    fontSize: '0.78rem',
                    lineHeight: 1.4,
                    boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
                    animation: 'wa-fadeUp 0.15s ease',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.6rem',
                      color: '#60a5fa',
                      fontWeight: 700,
                      marginBottom: '0.2rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                    }}
                  >
                    1️⃣ Saudação Inicial (Anti-Ban)
                  </div>
                  <div>
                    {selectedTemplate.hookMessage ||
                      'Olá, tudo bem? Posso te passar uma informação rápida?'}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      fontSize: '0.54rem',
                      color: 'rgba(255,255,255,0.4)',
                      marginTop: '3px',
                    }}
                  >
                    <span>
                      {new Date().toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    alignSelf: 'flex-end',
                    maxWidth: '85%',
                    background: '#202c33',
                    color: '#e9edef',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px 0 8px 8px',
                    fontSize: '0.76rem',
                    lineHeight: 1.35,
                    boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.6rem',
                      color: '#38bdf8',
                      fontWeight: 600,
                      marginBottom: '0.15rem',
                    }}
                  >
                    Cliente (Resposta simulada)
                  </div>
                  <div>Oi! Tudo bem, pode falar 😊</div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      fontSize: '0.54rem',
                      color: 'rgba(255,255,255,0.4)',
                      marginTop: '3px',
                    }}
                  >
                    <span>
                      {new Date(Date.now() + 12000).toLocaleTimeString(
                        'pt-BR',
                        {
                          hour: '2-digit',
                          minute: '2-digit',
                        }
                      )}
                    </span>
                  </div>
                </div>
              </>
            )}

            <div
              style={{
                alignSelf: 'flex-start',
                maxWidth: '92%',
                background: '#005c4b',
                color: 'white',
                padding: '0.6rem 0.9rem',
                borderRadius: '0 8px 8px 8px',
                fontSize: '0.82rem',
                lineHeight: 1.45,
                boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
                wordBreak: 'break-word',
                animation: 'wa-fadeUp 0.15s ease',
              }}
            >
              {selectedTemplate.enableHook && (
                <div
                  style={{
                    fontSize: '0.6rem',
                    color: '#60a5fa',
                    fontWeight: 700,
                    marginBottom: '0.35rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  2️⃣ Mensagem Principal / Oferta
                </div>
              )}
              {selectedTemplate.imageUrl && (
                <img
                  src={selectedTemplate.imageUrl}
                  alt="Mídia da Campanha"
                  style={{
                    borderRadius: '6px',
                    width: '100%',
                    maxHeight: '180px',
                    objectFit: 'cover',
                    marginBottom: '0.6rem',
                    border: '1px solid rgba(255,255,255,0.05)',
                  }}
                />
              )}
              <div style={{ whiteSpace: 'pre-wrap' }}>
                {previewText || selectedTemplate.body}
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  fontSize: '0.56rem',
                  color: 'rgba(255,255,255,0.4)',
                  marginTop: '4px',
                }}
              >
                <span>
                  {new Date(
                    Date.now() + (selectedTemplate.enableHook ? 20000 : 0)
                  ).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      <CampaignPreviewEstimates
        delayMin={delayMin}
        delayMax={delayMax}
        batchSize={batchSize}
        riskColor={riskColor}
        riskLabel={riskLabel}
        contactsCount={contactsCount}
        est={est}
      />
    </div>
  );
}
