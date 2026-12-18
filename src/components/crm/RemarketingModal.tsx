'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Megaphone, Send, X } from 'lucide-react';
import type { Stage } from './crm-types';
import {
  RemarketingAudiencePicker,
  type RemarketingPresetInfo,
  RemarketingSuccessView,
} from './RemarketingPresetSelector';

interface TemplateOption {
  id: string;
  name: string;
  body: string;
}

interface RemarketingModalProps {
  isOpen: boolean;
  stages: Stage[];
  initialStageId?: string | null;
  onClose: () => void;
  onCampaignLaunched?: () => void;
}

export function RemarketingModal({
  isOpen,
  stages,
  initialStageId = null,
  onClose,
  onCampaignLaunched,
}: RemarketingModalProps) {
  const [loading, setLoading] = useState(true);
  const [presets, setPresets] = useState<RemarketingPresetInfo[]>([]);
  const [templates, setTemplates] = useState<TemplateOption[]>([]);
  const [mode, setMode] = useState<'PRESET' | 'STAGE'>(
    initialStageId ? 'STAGE' : 'PRESET'
  );
  const [selectedPreset, setSelectedPreset] = useState('TRIAL_EXPIRED');
  const [selectedStageId, setSelectedStageId] = useState(initialStageId || '');
  const [previewCount, setPreviewCount] = useState(0);
  const [previewSample, setPreviewSample] = useState<
    Array<{ id: string; name: string | null; phone: string }>
  >([]);
  const [campaignName, setCampaignName] = useState(
    'Recuperação de Testes Vencidos'
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [startNow, setStartNow] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    targetCount: number;
    started: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setSuccessInfo(null);
    if (initialStageId) {
      setMode('STAGE');
      setSelectedStageId(initialStageId);
      const st = stages.find((s) => s.id === initialStageId);
      if (st) setCampaignName(`Remarketing - ${st.name}`);
    } else {
      setMode('PRESET');
    }

    setLoading(true);
    fetch('/api/crm/remarketing')
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setPresets(data.presets || []);
          setTemplates(data.templates || []);
          const firstPreset = (data.presets || []).find(
            (p: RemarketingPresetInfo) => p.id === 'TRIAL_EXPIRED'
          );
          if (firstPreset && !initialStageId) {
            setCustomMessage(firstPreset.defaultMessage);
          }
        }
      })
      .catch(() => setErrorMsg('Erro ao carregar públicos de remarketing.'))
      .finally(() => setLoading(false));
  }, [isOpen, initialStageId, stages]);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'STAGE' && !selectedStageId) {
      setPreviewCount(0);
      setPreviewSample([]);
      return;
    }
    const payload =
      mode === 'STAGE'
        ? { action: 'PREVIEW', stageId: selectedStageId || null }
        : { action: 'PREVIEW', funnelPreset: selectedPreset };

    fetch('/api/crm/remarketing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setPreviewCount(data.count || 0);
          setPreviewSample(data.sample || []);
        }
      })
      .catch(() => {});
  }, [isOpen, mode, selectedPreset, selectedStageId]);

  if (!isOpen) return null;

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/crm/remarketing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'LAUNCH_CAMPAIGN',
          campaignName: campaignName.trim() || 'Remarketing CRM',
          funnelPreset: mode === 'PRESET' ? selectedPreset : 'ALL',
          stageId: mode === 'STAGE' ? selectedStageId || null : null,
          templateId: selectedTemplateId || null,
          customMessage: selectedTemplateId ? null : customMessage,
          startNow,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'Erro ao criar campanha de remarketing.');
        return;
      }
      setSuccessInfo({
        targetCount: data.targetCount,
        started: data.started,
      });
      onCampaignLaunched?.();
    } catch {
      setErrorMsg('Erro de conexão ao disparar remarketing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.72)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      <div
        className="card-glass custom-scrollbar"
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          overflowY: 'auto',
          backgroundColor: '#16181c',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '16px',
          padding: '1.5rem',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'rgba(249, 115, 22, 0.16)',
                color: '#fb923c',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Megaphone size={19} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700 }}>
                Remarketing & Recuperação de Leads
              </h3>
              <p style={{ margin: 0, fontSize: '0.76rem', color: '#9ca3af' }}>
                Exclui automaticamente quem já assinou ou pediu opt-out.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#9ca3af',
              cursor: 'pointer',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <div
            style={{ padding: '2.5rem', textAlign: 'center', color: '#9ca3af' }}
          >
            <Loader2
              size={24}
              style={{ animation: 'spin 1s linear infinite', margin: '0 auto' }}
            />
            <div style={{ marginTop: '0.6rem', fontSize: '0.84rem' }}>
              Calculando públicos do funil...
            </div>
          </div>
        ) : successInfo ? (
          <RemarketingSuccessView
            targetCount={successInfo.targetCount}
            started={successInfo.started}
            onClose={onClose}
          />
        ) : (
          <form
            onSubmit={handleLaunch}
            style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
          >
            <RemarketingAudiencePicker
              mode={mode}
              presets={presets}
              stages={stages}
              selectedPreset={selectedPreset}
              selectedStageId={selectedStageId}
              onChangeMode={(next) => {
                setMode(next);
                if (next === 'STAGE' && !selectedStageId && stages[0]) {
                  setSelectedStageId(stages[0].id);
                  setCampaignName(`Remarketing - ${stages[0].name}`);
                }
              }}
              onSelectPreset={(preset) => {
                setMode('PRESET');
                setSelectedPreset(preset.id);
                setCampaignName(preset.label);
                if (!selectedTemplateId) {
                  setCustomMessage(preset.defaultMessage);
                }
              }}
              onSelectStage={(id) => {
                setSelectedStageId(id);
                const st = stages.find((s) => s.id === id);
                if (st) setCampaignName(`Remarketing - ${st.name}`);
              }}
            />

            <div
              style={{
                padding: '0.75rem',
                borderRadius: 10,
                background: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.2)',
                fontSize: '0.78rem',
                color: '#cbd5e1',
              }}
            >
              <strong>Público encontrado: {previewCount} lead(s)</strong>
              {previewSample.length > 0 && (
                <div style={{ marginTop: '0.3rem', color: '#9ca3af' }}>
                  Exemplos:{' '}
                  {previewSample
                    .map((s) => s.name || s.phone)
                    .slice(0, 4)
                    .join(', ')}
                  {previewCount > 4 ? ` e mais ${previewCount - 4}...` : ''}
                </div>
              )}
            </div>

            <div>
              <label className="form-label">Nome da Campanha</label>
              <input
                type="text"
                className="input-control"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="form-label">
                Template Existente (ou deixe em "Mensagem Personalizada")
              </label>
              <select
                className="input-control"
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
              >
                <option value="">✏️ Escrever Mensagem de Remarketing</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    📄 {t.name}
                  </option>
                ))}
              </select>
            </div>

            {!selectedTemplateId && (
              <div>
                <label className="form-label">
                  Mensagem de Recuperação (suporta {'{{nome}}'} e spintax)
                </label>
                <textarea
                  rows={4}
                  className="input-control"
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="Oi {{nome}}, tudo bem? Vi que você pediu um teste..."
                  required
                />
              </div>
            )}

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.82rem',
                color: '#d1d5db',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={startNow}
                onChange={(e) => setStartNow(e.target.checked)}
              />
              Iniciar disparo imediatamente com proteção anti-ban (25-60s entre
              envios)
            </label>

            {errorMsg && (
              <div
                style={{
                  padding: '0.65rem',
                  borderRadius: 8,
                  background: 'rgba(239, 68, 68, 0.12)',
                  color: '#f87171',
                  fontSize: '0.8rem',
                }}
              >
                {errorMsg}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.65rem',
                marginTop: '0.25rem',
              }}
            >
              <button
                type="button"
                onClick={onClose}
                className="btn btn-secondary"
                disabled={submitting}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || previewCount === 0}
                style={{ gap: '0.4rem' }}
              >
                <Send size={15} />
                {submitting
                  ? 'Criando Disparo...'
                  : `Criar & Disparar (${previewCount})`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
