'use client';

import React from 'react';
import { Edit3, FileText, ShieldCheck, Shuffle, Trash2 } from 'lucide-react';
import type { Template } from './template-types';

export function TemplatesTable({
  templates,
  loading,
  onNewTemplate,
  onEditTemplate,
  onDeleteTemplate,
}: {
  templates: Template[];
  loading: boolean;
  onNewTemplate: () => void;
  onEditTemplate: (tmpl: Template) => void;
  onDeleteTemplate: (id: string) => void;
}) {
  return (
    <div className="card-glass" style={{ padding: 0, overflow: 'hidden' }}>
      {loading ? (
        <div style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af' }}>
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
          <span>Carregando templates...</span>
        </div>
      ) : templates.length === 0 ? (
        <div style={{ padding: '4rem', textAlign: 'center', color: '#6b7280' }}>
          <FileText
            size={48}
            style={{ marginBottom: '1rem', strokeWidth: 1.5 }}
          />
          <p>Nenhum template cadastrado.</p>
          <button
            onClick={onNewTemplate}
            className="btn btn-primary"
            style={{ marginTop: '1rem' }}
          >
            Criar Primeiro Template
          </button>
        </div>
      ) : (
        <div
          className="table-container"
          style={{ border: 'none', borderRadius: 0 }}
        >
          <table className="custom-table">
            <thead>
              <tr>
                <th>Nome do Template</th>
                <th>Mensagem Principal</th>
                <th style={{ width: '170px' }}>Proteção Anti-Bloqueio</th>
                <th style={{ width: '110px' }}>Mídia</th>
                <th style={{ width: '130px' }}>Criado em</th>
                <th style={{ width: '100px', textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {templates.map((tmpl) => (
                <tr key={tmpl.id}>
                  <td style={{ fontWeight: 600 }}>{tmpl.name}</td>
                  <td
                    style={{
                      color: '#9ca3af',
                      maxWidth: '300px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {tmpl.body}
                  </td>
                  <td>
                    {tmpl.enableHook ? (
                      <span
                        className="badge badge-success"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          fontSize: '0.725rem',
                        }}
                        title={`Modo: ${tmpl.hookMode === 'ON_REPLY' ? 'Ao Responder' : `Após ${tmpl.hookDelay}s`} | ${tmpl.hookVariants?.length ? `${tmpl.hookVariants.length + 1} variações de saudação` : '1 variação'}`}
                      >
                        <ShieldCheck size={12} />2 Etapas (
                        {tmpl.hookMode === 'ON_REPLY'
                          ? 'Ao Responder'
                          : `${tmpl.hookDelay}s`}
                        )
                      </span>
                    ) : (
                      <span style={{ color: '#6b7280', fontSize: '0.8rem' }}>
                        1 Etapa Direta
                      </span>
                    )}
                    {(tmpl.bodyVariants?.length ?? 0) > 0 && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          fontSize: '0.68rem',
                          color: '#34d399',
                          background: 'rgba(52,211,153,0.08)',
                          border: '1px solid rgba(52,211,153,0.2)',
                          borderRadius: '99px',
                          padding: '0.1rem 0.4rem',
                          marginTop: '0.3rem',
                        }}
                        title={`${(tmpl.bodyVariants?.length ?? 0) + 1} versões do texto principal`}
                      >
                        <Shuffle size={10} />
                        {(tmpl.bodyVariants?.length ?? 0) + 1} textos
                      </span>
                    )}
                  </td>
                  <td>
                    {tmpl.imageUrl ? (
                      <span className="badge badge-info">Imagem</span>
                    ) : (
                      <span style={{ color: '#6b7280', fontSize: '0.8rem' }}>
                        Texto
                      </span>
                    )}
                  </td>
                  <td style={{ fontSize: '0.8125rem', color: '#9ca3af' }}>
                    {new Date(tmpl.createdAt).toLocaleDateString('pt-BR')}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.5rem',
                        justifyContent: 'center',
                      }}
                    >
                      <button
                        onClick={() => onEditTemplate(tmpl)}
                        style={{
                          color: '#3b82f6',
                          cursor: 'pointer',
                          padding: '0.25rem',
                          background: 'none',
                          border: 'none',
                        }}
                        title="Editar Template"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        onClick={() => onDeleteTemplate(tmpl.id)}
                        style={{
                          color: '#ef4444',
                          cursor: 'pointer',
                          padding: '0.25rem',
                          background: 'none',
                          border: 'none',
                        }}
                        title="Excluir Template"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
