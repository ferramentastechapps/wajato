/**
 * Skeleton global de carregamento (padrão "20 coisas", itens 2 e 5):
 * formato da página aparece carregando, sem tela branca nem salto de layout.
 * Inline <style> porque o skeleton precisa valer já no primeiro paint.
 */
export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando página"
      style={{
        minHeight: '100dvh',
        background: 'var(--bg-primary)',
        padding: '1.5rem',
        boxSizing: 'border-box',
      }}
    >
      <style>{`
        @keyframes wajatoSkeletonPulse {
          0%, 100% { opacity: 0.45; }
          50% { opacity: 0.9; }
        }
        .wajato-skeleton {
          background: var(--bg-tertiary, #26282d);
          border-radius: 0.75rem;
          animation: wajatoSkeletonPulse 1.2s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .wajato-skeleton { animation: none; }
        }
      `}</style>
      <div
        style={{
          maxWidth: '1100px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        <div className="wajato-skeleton" style={{ height: '2rem', width: 'min(320px, 70%)' }} />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '1rem',
          }}
        >
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="wajato-skeleton" style={{ height: '7rem' }} />
          ))}
        </div>
        <div className="wajato-skeleton" style={{ height: '16rem' }} />
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
          Carregando…
        </p>
      </div>
    </div>
  );
}
