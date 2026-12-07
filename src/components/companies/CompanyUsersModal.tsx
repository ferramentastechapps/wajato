'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound, Trash2, X } from 'lucide-react';
import type { Company, CompanyUser } from './company-types';
import { CompanyUserForm } from './CompanyUserForm';

export function CompanyUsersModal({
  company,
  onClose,
}: {
  company: Company;
  onClose: () => void;
}) {
  const [companyUsers, setCompanyUsers] = useState<CompanyUser[]>([]);
  const [userLoading, setUserLoading] = useState(false);

  const fetchCompanyUsers = async (companyId: string) => {
    setUserLoading(true);
    try {
      const res = await fetch(`/api/users?companyId=${companyId}`);
      if (res.ok) {
        const data = await res.json();
        setCompanyUsers(data.users || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUserLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanyUsers(company.id);
  }, [company.id]);

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Tem certeza que deseja excluir este acesso?')) return;
    try {
      const res = await fetch(`/api/users/${userId}`, { method: 'DELETE' });
      if (res.ok) {
        fetchCompanyUsers(company.id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 1000 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '650px',
          width: '100%',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div
          className="modal-header"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
        >
          <h3
            className="modal-title"
            style={{
              fontSize: '1.1rem',
              fontWeight: 700,
              color: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <KeyRound size={18} color="#38bdf8" />
            Acessos da Empresa: {company.name}
          </h3>
          <X className="modal-close" onClick={onClose} />
        </div>

        <div
          className="modal-body"
          style={{ padding: '1.5rem', maxHeight: '70vh', overflowY: 'auto' }}
        >
          <CompanyUserForm
            companyId={company.id}
            onCreated={() => fetchCompanyUsers(company.id)}
          />

          <div>
            <h4
              style={{
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#94a3b8',
                marginBottom: '0.75rem',
              }}
            >
              Usuários com acesso a esta empresa ({companyUsers.length})
            </h4>

            {userLoading ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '1rem',
                  color: '#94a3b8',
                  fontSize: '0.8rem',
                }}
              >
                Carregando usuários...
              </div>
            ) : companyUsers.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '1.5rem',
                  background: 'rgba(255,255,255,0.01)',
                  borderRadius: '8px',
                  color: '#64748b',
                  fontSize: '0.8rem',
                }}
              >
                Nenhum usuário exclusivo vinculado a esta empresa ainda.
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                {companyUsers.map((u) => (
                  <div
                    key={u.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.05)',
                      borderRadius: '8px',
                      padding: '0.65rem 0.85rem',
                    }}
                  >
                    <div>
                      <strong
                        style={{
                          fontSize: '0.82rem',
                          color: '#f8fafc',
                          display: 'block',
                        }}
                      >
                        {u.name || u.username}
                      </strong>
                      <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                        Usuário:{' '}
                        <code style={{ color: '#38bdf8' }}>{u.username}</code>{' '}
                        {u.email && `• ${u.email}`} • Cargo: {u.role}
                      </span>
                    </div>
                    <button
                      title="Remover acesso"
                      onClick={() => handleDeleteUser(u.id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ef4444',
                        cursor: 'pointer',
                        padding: '0.3rem',
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          className="modal-footer"
          style={{
            borderTop: '1px solid rgba(255,255,255,0.08)',
            padding: '0.75rem 1.5rem',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
