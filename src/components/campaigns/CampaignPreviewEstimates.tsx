import React from 'react';

interface CampaignPreviewEstimatesProps {
  delayMin: number;
  delayMax: number;
  batchSize: number;
  riskColor: string;
  riskLabel: string;
  contactsCount: number;
  est: { min: string; max: string } | null;
}

export function CampaignPreviewEstimates({
  delayMin,
  delayMax,
  batchSize,
  riskColor,
  riskLabel,
  contactsCount,
  est,
}: CampaignPreviewEstimatesProps) {
  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.02)',
        borderTop: '1px solid rgba(255,255,255,0.05)',
        padding: '1rem',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.6rem',
          marginBottom: '0.6rem',
          fontSize: '0.72rem',
        }}
      >
        <div
          style={{
            color: 'rgba(255,255,255,0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.2rem',
          }}
        >
          <span translate="no">
            ⏱️ Delay:{' '}
            <strong style={{ color: '#f8fafc' }}>
              {delayMin} seg – {delayMax} seg
            </strong>
          </span>
          <span>
            🎲 Textos:{' '}
            <strong style={{ color: '#60a5fa' }}>via template</strong>
          </span>
        </div>
        <div
          style={{
            color: 'rgba(255,255,255,0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.2rem',
          }}
        >
          <span>
            ☕ Cooldown:{' '}
            <strong style={{ color: '#a78bfa' }}>
              {batchSize > 0 ? `Lote de ${batchSize} msgs` : 'Desativado'}
            </strong>
          </span>
          <span>
            🛡️ Risco Ban:{' '}
            <strong style={{ color: riskColor }}>{riskLabel}</strong>
          </span>
        </div>
      </div>
      {contactsCount > 0 && est && (
        <>
          <div
            style={{
              height: '1px',
              background: 'rgba(255,255,255,0.05)',
              marginBottom: '0.5rem',
            }}
          />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.72rem',
              color: 'rgba(255,255,255,0.4)',
            }}
          >
            <span>
              Total de Contatos:{' '}
              <strong style={{ color: '#f8fafc' }}>{contactsCount}</strong>
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.72rem',
              color: 'rgba(255,255,255,0.4)',
              marginTop: '0.2rem',
            }}
          >
            <span>Duração Total Estimada:</span>
            <span style={{ fontWeight: 700, color: '#10b981' }}>
              {est.min} ~ {est.max}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
