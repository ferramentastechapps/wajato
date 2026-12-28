import Link from 'next/link';
import { MessageSquare } from 'lucide-react';

/** 404 com a identidade do WaJato (padrão "20 coisas", item 17). */
export default function NotFound() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)',
      }}
    >
      <div
        className="card-glass"
        style={{
          maxWidth: '420px',
          width: '100%',
          textAlign: 'center',
          padding: '2.5rem 1.75rem',
          borderRadius: '1rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            color: 'var(--primary)',
            fontWeight: 700,
            fontSize: '1.25rem',
            marginBottom: '1.25rem',
          }}
        >
          <MessageSquare size={24} style={{ fill: 'currentColor' }} />
          <span>WaJato</span>
        </div>
        <p
          style={{
            fontSize: '3rem',
            fontWeight: 800,
            lineHeight: 1,
            margin: '0 0 0.5rem',
          }}
        >
          404
        </p>
        <h1 style={{ fontSize: '1.125rem', margin: '0 0 0.5rem' }}>
          Página não encontrada
        </h1>
        <p
          style={{
            color: 'var(--text-secondary)',
            margin: '0 0 1.5rem',
            fontSize: '0.9375rem',
          }}
        >
          Esse endereço não existe ou foi movido. Volte para o início ou use a
          busca com Ctrl+K dentro do sistema.
        </p>
        <div
          style={{
            display: 'flex',
            gap: '0.75rem',
            justifyContent: 'center',
            flexWrap: 'wrap',
          }}
        >
          <Link href="/" className="btn btn-primary">
            Voltar ao início
          </Link>
          <Link href="/chat" className="btn btn-secondary">
            Ir para Conversas
          </Link>
        </div>
      </div>
    </div>
  );
}
