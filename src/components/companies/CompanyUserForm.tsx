'use client';

import React, { useState } from 'react';
import { AlertCircle, UserCheck } from 'lucide-react';

export function CompanyUserForm({
  companyId,
  onCreated,
}: {
  companyId: string;
  onCreated: () => void;
}) {
  const [userForm, setUserForm] = useState({
    username: '',
    email: '',
    name: '',
    password: '',
    role: 'OPERATOR',
  });
  const [userError, setUserError] = useState('');
  const [userSubmitting, setUserSubmitting] = useState(false);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserSubmitting(true);
    setUserError('');
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...userForm,
          companyId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Erro ao criar usuário');
      }
      setUserForm({
        username: '',
        email: '',
        name: '',
        password: '',
        role: 'OPERATOR',
      });
      onCreated();
    } catch (err: any) {
      setUserError(err.message || 'Erro ao cadastrar usuário');
    } finally {
      setUserSubmitting(false);
    }
  };

  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: '10px',
        padding: '1.25rem',
        marginBottom: '1.5rem',
      }}
    >
      <h4
        style={{
          fontSize: '0.9rem',
          fontWeight: 600,
          color: '#e2e8f0',
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
        }}
      >
        <UserCheck size={16} color="#3b82f6" /> Criar Novo Acesso (Email e
        Senha)
      </h4>

      {userError && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            backgroundColor: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.2)',
            color: '#ef4444',
            padding: '0.6rem 0.8rem',
            borderRadius: '8px',
            fontSize: '0.78rem',
            marginBottom: '1rem',
          }}
        >
          <AlertCircle size={15} />
          <span>{userError}</span>
        </div>
      )}

      <form
        onSubmit={handleCreateUser}
        style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.75rem',
          }}
        >
          <div>
            <label
              style={{
                fontSize: '0.75rem',
                color: '#94a3b8',
                display: 'block',
                marginBottom: '0.25rem',
              }}
            >
              Nome Completo
            </label>
            <input
              type="text"
              className="input-control"
              placeholder="Ex: João Silva"
              value={userForm.name}
              onChange={(e) =>
                setUserForm({ ...userForm, name: e.target.value })
              }
              required
              style={{ width: '100%', fontSize: '0.8rem' }}
            />
          </div>
          <div>
            <label
              style={{
                fontSize: '0.75rem',
                color: '#94a3b8',
                display: 'block',
                marginBottom: '0.25rem',
              }}
            >
              Nome de Usuário (Login)
            </label>
            <input
              type="text"
              className="input-control"
              placeholder="Ex: joao.empresa"
              value={userForm.username}
              onChange={(e) =>
                setUserForm({ ...userForm, username: e.target.value })
              }
              required
              style={{ width: '100%', fontSize: '0.8rem' }}
            />
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.2fr 1fr',
            gap: '0.75rem',
          }}
        >
          <div>
            <label
              style={{
                fontSize: '0.75rem',
                color: '#94a3b8',
                display: 'block',
                marginBottom: '0.25rem',
              }}
            >
              E-mail de Acesso
            </label>
            <input
              type="email"
              className="input-control"
              placeholder="Ex: joao@empresa.com"
              value={userForm.email}
              onChange={(e) =>
                setUserForm({ ...userForm, email: e.target.value })
              }
              required
              style={{ width: '100%', fontSize: '0.8rem' }}
            />
          </div>
          <div>
            <label
              style={{
                fontSize: '0.75rem',
                color: '#94a3b8',
                display: 'block',
                marginBottom: '0.25rem',
              }}
            >
              Senha Inicial
            </label>
            <input
              type="password"
              className="input-control"
              placeholder="Mínimo 6 caracteres"
              value={userForm.password}
              onChange={(e) =>
                setUserForm({ ...userForm, password: e.target.value })
              }
              required
              style={{ width: '100%', fontSize: '0.8rem' }}
            />
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            marginTop: '0.5rem',
          }}
        >
          <button
            type="submit"
            className="btn btn-primary"
            disabled={userSubmitting}
            style={{ fontSize: '0.8rem', padding: '0.5rem 1rem' }}
          >
            {userSubmitting ? 'Cadastrando...' : 'Cadastrar Usuário'}
          </button>
        </div>
      </form>
    </div>
  );
}
