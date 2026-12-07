'use client';

import React from 'react';
import {
  Edit,
  HelpCircle,
  KeyRound,
  Send,
  ShoppingBag,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import type { Company } from './company-types';

export function CompanyCard({
  comp,
  onSetDefault,
  onOpenUsers,
  onEdit,
  onDelete,
}: {
  comp: Company;
  onSetDefault: (comp: Company) => void;
  onOpenUsers: (comp: Company) => void;
  onEdit: (comp: Company) => void;
  onDelete: (id: string, name: string) => void;
}) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        border: comp.isDefault
          ? '1px solid rgba(59, 130, 246, 0.35)'
          : '1px solid var(--border)',
        background: comp.isDefault
          ? 'linear-gradient(180deg, rgba(59, 130, 246, 0.04) 0%, rgba(0,0,0,0.2) 100%)'
          : undefined,
        boxShadow: comp.isDefault
          ? '0 8px 24px rgba(59, 130, 246, 0.08)'
          : undefined,
      }}
    >
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: '0.75rem',
            gap: '0.5rem',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                flexWrap: 'wrap',
              }}
            >
              <h3
                style={{
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  margin: 0,
                  color: '#f8fafc',
                }}
              >
                {comp.name}
              </h3>
              {comp.isDefault && (
                <span
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '12px',
                    background: 'rgba(59, 130, 246, 0.15)',
                    color: '#3b82f6',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                  }}
                >
                  <Star size={10} style={{ fill: '#3b82f6' }} /> Padrão
                </span>
              )}
            </div>
            {comp.segment && (
              <span
                style={{
                  fontSize: '0.75rem',
                  color: '#94a3b8',
                  marginTop: '0.2rem',
                  display: 'block',
                }}
              >
                {comp.segment}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.35rem' }}>
            {!comp.isDefault && (
              <button
                title="Tornar empresa padrão"
                onClick={() => onSetDefault(comp)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#94a3b8',
                  padding: '0.3rem',
                }}
              >
                <Star size={15} />
              </button>
            )}
            <button
              title="Gerenciar acessos / usuários desta empresa"
              onClick={() => onOpenUsers(comp)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#38bdf8',
                padding: '0.3rem',
              }}
            >
              <KeyRound size={15} />
            </button>
            <button
              title="Editar empresa"
              onClick={() => onEdit(comp)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#94a3b8',
                padding: '0.3rem',
              }}
            >
              <Edit size={15} />
            </button>
            <button
              title="Excluir empresa"
              onClick={() => onDelete(comp.id, comp.name)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#ef4444',
                padding: '0.3rem',
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        <p
          style={{
            fontSize: '0.8rem',
            color: '#cbd5e1',
            lineHeight: 1.45,
            marginBottom: '1rem',
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {comp.description}
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.5rem',
            marginBottom: '1.25rem',
            fontSize: '0.72rem',
          }}
        >
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.02)',
              padding: '0.5rem 0.65rem',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.04)',
            }}
          >
            <span
              style={{
                color: '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
              }}
            >
              <ShoppingBag size={12} color="#38bdf8" /> Catálogo & Preços
            </span>
            <strong
              style={{
                color: comp.productsServices ? '#38bdf8' : '#64748b',
                marginTop: '0.2rem',
                display: 'block',
              }}
            >
              {comp.productsServices ? 'Configurado' : 'Pendente'}
            </strong>
          </div>

          <div
            style={{
              background: 'rgba(255, 255, 255, 0.02)',
              padding: '0.5rem 0.65rem',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.04)',
            }}
          >
            <span
              style={{
                color: '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
              }}
            >
              <HelpCircle size={12} color="#a78bfa" /> FAQ & Políticas
            </span>
            <strong
              style={{
                color: comp.faq || comp.policies ? '#a78bfa' : '#64748b',
                marginTop: '0.2rem',
                display: 'block',
              }}
            >
              {comp.faq || comp.policies ? 'Configurado' : 'Vazio'}
            </strong>
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '1px solid rgba(255,255,255,0.06)',
          paddingTop: '0.75rem',
          fontSize: '0.72rem',
          color: '#94a3b8',
        }}
      >
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <span
            style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
          >
            <Send size={11} /> {comp._count?.campaigns || 0} campanhas
          </span>
          <span
            style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
          >
            <Users size={11} /> {comp._count?.contacts || 0} clientes
          </span>
        </div>

        <button
          onClick={() => onOpenUsers(comp)}
          className="btn btn-secondary"
          style={{
            padding: '0.25rem 0.6rem',
            fontSize: '0.7rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.3rem',
            color: '#38bdf8',
          }}
        >
          <KeyRound size={12} /> Acessos
        </button>
        <button
          onClick={() => onEdit(comp)}
          className="btn btn-secondary"
          style={{ padding: '0.25rem 0.6rem', fontSize: '0.7rem' }}
        >
          Ver Detalhes
        </button>
      </div>
    </div>
  );
}
