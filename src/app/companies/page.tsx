'use client';

import React, { useEffect, useState } from 'react';
import { Building2, Plus, Search } from 'lucide-react';
import { CompanyCard } from '@/components/companies/CompanyCard';
import { CompanyFormModal } from '@/components/companies/CompanyFormModal';
import { CompanyUsersModal } from '@/components/companies/CompanyUsersModal';
import type { Company } from '@/components/companies/company-types';
import AppLayout from '@/components/layout/AppLayout';
import { logger } from '@/lib/logger';

function CompaniesToolbar({
  search,
  onSearchChange,
  onCreate,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  onCreate: () => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '2rem',
        flexWrap: 'wrap',
        gap: '1rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          maxWidth: '400px',
          width: '100%',
        }}
      >
        <div style={{ position: 'relative', width: '100%' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '0.85rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#94a3b8',
            }}
          />
          <input
            type="text"
            className="input-control"
            placeholder="Buscar empresas por nome, ramo..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            style={{
              paddingLeft: '2.5rem',
              width: '100%',
              fontSize: '0.85rem',
            }}
          />
        </div>
      </div>

      <button
        onClick={onCreate}
        className="btn btn-primary"
        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
      >
        <Plus size={16} /> Nova Empresa
      </button>
    </div>
  );
}

function CompaniesEmptyOrLoading({
  loading,
  search,
  onCreate,
}: {
  loading: boolean;
  search: string;
  onCreate: () => void;
}) {
  if (loading) {
    return (
      <div
        className="card-glass"
        style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af' }}
      >
        <div
          style={{
            width: '32px',
            height: '32px',
            border: '3px solid rgba(59, 130, 246,0.1)',
            borderTopColor: '#3b82f6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 1rem',
          }}
        />
        <span>Carregando empresas e bases de conhecimento...</span>
      </div>
    );
  }
  return (
    <div
      className="card-glass"
      style={{ padding: '4rem', textAlign: 'center', color: '#6b7280' }}
    >
      <Building2 size={48} style={{ marginBottom: '1rem', strokeWidth: 1.5 }} />
      <p>
        {search
          ? 'Nenhuma empresa encontrada com este filtro.'
          : 'Nenhuma empresa cadastrada ainda.'}
      </p>
      <button
        onClick={onCreate}
        className="btn btn-primary"
        style={{ marginTop: '1rem' }}
      >
        Cadastrar Primeira Empresa
      </button>
    </div>
  );
}

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [userModalCompany, setUserModalCompany] = useState<Company | null>(
    null
  );

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/companies');
      if (res.ok) {
        const data = await res.json();
        setCompanies(data.companies || []);
      }
    } catch (err) {
      logger.error('Erro ao buscar empresas', {
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Deseja realmente excluir a empresa "${name}"?`)) return;
    try {
      const res = await fetch(`/api/companies/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchCompanies();
      } else {
        const data = await res.json();
        alert(`Erro: ${data.message}`);
      }
    } catch {
      alert('Erro de conexão ao excluir.');
    }
  };

  const handleSetDefault = async (comp: Company) => {
    if (comp.isDefault) return;
    try {
      const res = await fetch(`/api/companies/${comp.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...comp, isDefault: true }),
      });
      if (res.ok) fetchCompanies();
    } catch (err) {
      logger.error('Erro ao definir empresa padrão', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const filteredCompanies = companies.filter((c) => {
    const s = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(s) ||
      Boolean(c.segment && c.segment.toLowerCase().includes(s)) ||
      c.description.toLowerCase().includes(s)
    );
  });

  const openCreateModal = () => {
    setEditingCompany(null);
    setIsModalOpen(true);
  };

  const openEditModal = (comp: Company) => {
    setEditingCompany(comp);
    setIsModalOpen(true);
  };

  return (
    <AppLayout title="Empresas & Base de Conhecimento IA">
      <CompaniesToolbar
        search={search}
        onSearchChange={setSearch}
        onCreate={openCreateModal}
      />

      {loading || filteredCompanies.length === 0 ? (
        <CompaniesEmptyOrLoading
          loading={loading}
          search={search}
          onCreate={openCreateModal}
        />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
            gap: '1.5rem',
          }}
        >
          {filteredCompanies.map((comp) => (
            <CompanyCard
              key={comp.id}
              comp={comp}
              onSetDefault={handleSetDefault}
              onOpenUsers={setUserModalCompany}
              onEdit={openEditModal}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {isModalOpen && (
        <CompanyFormModal
          key={editingCompany?.id || 'new'}
          editingCompany={editingCompany}
          defaultWhenEmpty={companies.length === 0}
          onClose={() => setIsModalOpen(false)}
          onSaved={() => {
            setIsModalOpen(false);
            fetchCompanies();
          }}
        />
      )}

      {userModalCompany && (
        <CompanyUsersModal
          key={userModalCompany.id}
          company={userModalCompany}
          onClose={() => setUserModalCompany(null)}
        />
      )}

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </AppLayout>
  );
}
