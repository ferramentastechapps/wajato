'use client';

import React from 'react';
import { FileText, Plus, X } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useTemplateForm } from '@/components/templates/useTemplateForm';
import { TemplateHookSection } from '@/components/templates/TemplateHookSection';
import { TemplateMediaSection } from '@/components/templates/TemplateMediaSection';
import { TemplateBodyVariantsSection } from '@/components/templates/TemplateBodyVariantsSection';
import { TemplateWhatsAppPreview } from '@/components/templates/TemplateWhatsAppPreview';
import { TemplatesTable } from '@/components/templates/TemplatesTable';

export default function TemplatesPage() {
  const f = useTemplateForm();

  return (
    <AppLayout title="Templates">
      {!f.showEditor && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.5rem',
          }}
        >
          <p style={{ color: '#9ca3af', fontSize: '0.875rem' }}>
            Crie modelos de mensagens com fotos, links e proteção em 2 etapas
            anti-bloqueio.
          </p>
          <button onClick={f.handleNewTemplate} className="btn btn-primary">
            <Plus size={16} />
            Novo Template
          </button>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: f.showEditor ? '1.25fr 0.75fr' : '1fr',
          gap: '2rem',
        }}
      >
        {f.showEditor && (
          <div className="card-glass" style={{ padding: '2rem' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.75rem',
                borderBottom: '1px solid var(--border)',
                paddingBottom: '1rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                }}
              >
                <div
                  style={{
                    padding: '0.5rem',
                    borderRadius: '8px',
                    background: 'rgba(59, 130, 246,0.1)',
                    color: '#3b82f6',
                  }}
                >
                  <FileText size={20} />
                </div>
                <div>
                  <h3
                    style={{
                      fontSize: '1.25rem',
                      fontWeight: 600,
                      color: '#f3f4f6',
                    }}
                  >
                    {f.editingTemplateId
                      ? 'Editar Template'
                      : 'Criar Novo Template'}
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
                    Configure os dados principais e ative o envio em 2 etapas se
                    desejar.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => f.setShowEditor(false)}
                style={{
                  color: '#9ca3af',
                  cursor: 'pointer',
                  background: 'none',
                  border: 'none',
                  padding: '0.25rem',
                }}
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={f.handleSubmit}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1.5rem',
              }}
            >
              <div className="form-group">
                <label className="form-label">Nome do Template</label>
                <input
                  type="text"
                  className="input-control"
                  placeholder="Ex: Convite Grupo Promoções VIP"
                  value={f.name}
                  onChange={(e) => f.setName(e.target.value)}
                  required
                  disabled={f.isSubmitting}
                />
              </div>

              <TemplateHookSection
                enableHook={f.enableHook}
                onToggleEnableHook={() => f.setEnableHook(!f.enableHook)}
                hookMode={f.hookMode}
                onHookModeChange={f.setHookMode}
                hookDelay={f.hookDelay}
                onHookDelayChange={f.setHookDelay}
                hookMessage={f.hookMessage}
                onHookMessageChange={f.setHookMessage}
                hookVariants={f.hookVariants}
                onAddHookVariant={() =>
                  f.setHookVariants((prev) => [...prev, ''])
                }
                onHookVariantChange={(idx, val) =>
                  f.setHookVariants((prev) => {
                    const next = [...prev];
                    next[idx] = val;
                    return next;
                  })
                }
                onRemoveHookVariant={(idx) => {
                  f.setHookVariants((prev) => prev.filter((_, i) => i !== idx));
                  f.setPreviewHookIdx(0);
                }}
                hookTextareaRef={f.hookTextareaRef}
                onInjectVariable={(v) => f.injectVariable(v, 'hook')}
              />

              <TemplateMediaSection
                key={`${f.editingTemplateId || 'new'}-${f.showEditor}`}
                imageUrl={f.imageUrl}
                onImageUrlChange={f.setImageUrl}
                imageUploadMode={f.imageUploadMode}
                onImageUploadModeChange={f.setImageUploadMode}
                isSubmitting={f.isSubmitting}
              />

              <TemplateBodyVariantsSection
                body={f.body}
                onBodyChange={f.setBody}
                bodyVariants={f.bodyVariants}
                onAddVariant={() => f.setBodyVariants((prev) => [...prev, ''])}
                onVariantChange={(idx, val) =>
                  f.setBodyVariants((prev) => {
                    const next = [...prev];
                    next[idx] = val;
                    return next;
                  })
                }
                onRemoveVariant={(idx) => {
                  f.setBodyVariants((prev) => prev.filter((_, i) => i !== idx));
                  f.setPreviewBodyIdx(0);
                }}
                onVariantFocus={f.setPreviewBodyIdx}
                enableHook={f.enableHook}
                isSubmitting={f.isSubmitting}
                textareaRef={f.textareaRef}
                onInjectVariable={(v) => f.injectVariable(v, 'main')}
              />

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '1rem',
                  marginTop: '1rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => f.setShowEditor(false)}
                  className="btn btn-secondary"
                  disabled={f.isSubmitting}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={f.isSubmitting}
                >
                  {f.isSubmitting ? 'Salvando...' : 'Salvar Template'}
                </button>
              </div>
            </form>
          </div>
        )}

        {f.showEditor && (
          <TemplateWhatsAppPreview
            body={f.body}
            bodyVariants={f.bodyVariants}
            imageUrl={f.imageUrl}
            enableHook={f.enableHook}
            hookMessage={f.hookMessage}
            hookVariants={f.hookVariants}
            hookMode={f.hookMode}
            hookDelay={f.hookDelay}
            previewHookIdx={f.previewHookIdx}
            onPreviewHookIdxChange={f.setPreviewHookIdx}
            previewBodyIdx={f.previewBodyIdx}
            onPreviewBodyIdxChange={f.setPreviewBodyIdx}
          />
        )}
      </div>

      {!f.showEditor && (
        <TemplatesTable
          templates={f.templates}
          loading={f.loading}
          onNewTemplate={f.handleNewTemplate}
          onEditTemplate={f.handleEditTemplate}
          onDeleteTemplate={f.handleDeleteTemplate}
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
        @keyframes fadeBodyVariant {
          from {
            transform: translateY(6px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </AppLayout>
  );
}
