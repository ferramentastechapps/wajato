'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Lock, MessageSquare, User } from 'lucide-react';

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_failed:
    'Houve um problema de autenticação com o Google. Tente novamente.',
  google_not_configured:
    'O login com Google não está ativo ou não foi configurado no servidor.',
  google_email_missing:
    'O Google não compartilhou o e-mail associado à sua conta.',
};

function resolveGoogleErrorMessage(err: string, email: string | null): string {
  if (err === 'google_unauthorized') {
    return `Acesso não autorizado. O e-mail (${email || ''}) não está cadastrado no painel.`;
  }
  return (
    GOOGLE_ERROR_MESSAGES[err] ||
    'Falha ao autenticar com o Google. Tente novamente.'
  );
}

function GoogleLoginButton({
  disabled,
  googleLoading,
  onClick,
}: {
  disabled: boolean;
  googleLoading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      id="btn-google-login"
      onClick={onClick}
      disabled={disabled}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        backgroundColor: '#ffffff',
        color: '#1f2937',
        border: '1px solid #e5e7eb',
        borderRadius: '10px',
        padding: '0.78rem',
        fontSize: '0.95rem',
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.2s ease',
        boxShadow: '0 1px 3px 0 rgba(0,0,0,0.1)',
        marginBottom: '1.25rem',
        opacity: disabled ? 0.7 : 1,
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          fill="#4285F4"
        />
        <path
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          fill="#34A853"
        />
        <path
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          fill="#FBBC05"
        />
        <path
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          fill="#EA4335"
        />
      </svg>
      {googleLoading ? 'Redirecionando...' : 'Continuar com Google'}
    </button>
  );
}

function CredentialsForm({
  username,
  password,
  loading,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
}: {
  username: string;
  password: string;
  loading: boolean;
  onUsernameChange: (val: string) => void;
  onPasswordChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit}>
      <div className="form-group">
        <label className="form-label" htmlFor="username">
          Usuário
        </label>
        <div style={{ position: 'relative' }}>
          <User
            size={18}
            style={{
              position: 'absolute',
              left: '1rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#6b7280',
            }}
          />
          <input
            id="username"
            type="text"
            className="input-control"
            style={{ paddingLeft: '2.75rem' }}
            placeholder="Seu usuário"
            value={username}
            onChange={(e) => onUsernameChange(e.target.value)}
            required
            disabled={loading}
          />
        </div>
      </div>

      <div className="form-group" style={{ marginBottom: '2rem' }}>
        <label className="form-label" htmlFor="password">
          Senha
        </label>
        <div style={{ position: 'relative' }}>
          <Lock
            size={18}
            style={{
              position: 'absolute',
              left: '1rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#6b7280',
            }}
          />
          <input
            id="password"
            type="password"
            className="input-control"
            style={{ paddingLeft: '2.75rem' }}
            placeholder="Sua senha"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            required
            disabled={loading}
          />
        </div>
      </div>

      <button
        type="submit"
        className="btn btn-primary"
        style={{ width: '100%', padding: '0.75rem' }}
        disabled={loading}
      >
        {loading ? 'Entrando...' : 'Entrar no Painel'}
      </button>
    </form>
  );
}

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const err = params.get('error');
    if (err) {
      setError(resolveGoogleErrorMessage(err, params.get('email')));
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Falha ao realizar login');
      }
      window.location.href = '/';
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Erro ao conectar ao servidor'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0b0f19',
        padding: '1rem',
      }}
    >
      <div
        className="card-glass card-glow"
        style={{ maxWidth: '420px', width: '100%', padding: '2.5rem' }}
      >
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div
            style={{
              display: 'inline-flex',
              width: '60px',
              height: '60px',
              borderRadius: '16px',
              backgroundColor: 'rgba(59, 130, 246, 0.1)',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#3b82f6',
              marginBottom: '1rem',
            }}
          >
            <MessageSquare size={32} />
          </div>
          <h2 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>
            Acessar WaJato
          </h2>
          <p style={{ color: '#9ca3af', fontSize: '0.875rem' }}>
            Painel de Disparo em Massa WhatsApp
          </p>
        </div>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              color: '#ef4444',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              marginBottom: '1.5rem',
              fontSize: '0.875rem',
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <GoogleLoginButton
          disabled={loading || googleLoading}
          googleLoading={googleLoading}
          onClick={() => {
            setGoogleLoading(true);
            window.location.href = '/api/auth/google';
          }}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '1.5rem',
          }}
        >
          <div
            style={{
              flex: 1,
              height: '1px',
              backgroundColor: 'rgba(255,255,255,0.1)',
            }}
          />
          <span
            style={{
              color: '#6b7280',
              fontSize: '0.8rem',
              whiteSpace: 'nowrap',
            }}
          >
            ou entre com usuário
          </span>
          <div
            style={{
              flex: 1,
              height: '1px',
              backgroundColor: 'rgba(255,255,255,0.1)',
            }}
          />
        </div>

        <CredentialsForm
          username={username}
          password={password}
          loading={loading}
          onUsernameChange={setUsername}
          onPasswordChange={setPassword}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}
