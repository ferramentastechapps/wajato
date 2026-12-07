'use client';

import React, { useState, useEffect } from 'react';
import { X, Flame, Save, AlertCircle } from 'lucide-react';
import {
  EditWarmupFormState,
  EditWarmupScheduleFields,
} from '@/components/warmup/EditWarmupScheduleFields';
import { EditWarmupMaintenanceSection } from '@/components/warmup/EditWarmupMaintenanceSection';

interface Props {
  campaignId: string;
  onClose: () => void;
  onUpdated: () => void;
}

type CampaignResponse = Omit<
  EditWarmupFormState,
  'name' | 'customContext' | 'continuousMode'
> & {
  id: string;
  sourceInstance: string;
  name?: string | null;
  customContext?: string | null;
  continuousMode?: boolean;
};

const INITIAL_FORM: EditWarmupFormState = {
  name: '',
  targetPhone: '',
  currentDay: 1,
  totalDays: 30,
  msgsSentToday: 0,
  targetMsgsToday: 5,
  startHour: 8,
  endHour: 22,
  customContext: '',
  initialMsgsPerDay: 5,
  maxMsgsPerDay: 150,
  continuousMode: true,
};

export default function EditWarmupModal({
  campaignId,
  onClose,
  onUpdated,
}: Props) {
  const [sourceInstance, setSourceInstance] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState<EditWarmupFormState>(INITIAL_FORM);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/warmup/${campaignId}`)
      .then((r) => {
        if (!r.ok) throw new Error('Erro ao carregar dados da campanha.');
        return r.json();
      })
      .then((data: CampaignResponse) => {
        setSourceInstance(data.sourceInstance);
        setForm({
          name: data.name || '',
          targetPhone: data.targetPhone || '',
          currentDay: data.currentDay,
          totalDays: data.totalDays,
          msgsSentToday: data.msgsSentToday,
          targetMsgsToday: data.targetMsgsToday,
          startHour: data.startHour,
          endHour: data.endHour,
          customContext: data.customContext || '',
          initialMsgsPerDay: data.initialMsgsPerDay,
          maxMsgsPerDay: data.maxMsgsPerDay,
          continuousMode:
            data.continuousMode !== undefined ? data.continuousMode : true,
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [campaignId]);

  const patchForm = (patch: Partial<EditWarmupFormState>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.targetPhone.trim()) {
      setError('Telefone de destino é obrigatório.');
      return;
    }

    if (form.startHour >= form.endHour) {
      setError('A hora de início deve ser menor que a hora de término.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/warmup/${campaignId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim() || null,
          targetPhone: form.targetPhone.replace(/\D/g, '').trim(),
          currentDay: form.currentDay,
          totalDays: form.totalDays,
          msgsSentToday: form.msgsSentToday,
          targetMsgsToday: form.targetMsgsToday,
          startHour: form.startHour,
          endHour: form.endHour,
          customContext: form.customContext.trim() || null,
          initialMsgsPerDay: form.initialMsgsPerDay,
          maxMsgsPerDay: form.maxMsgsPerDay,
          continuousMode: form.continuousMode,
        }),
      });

      const data = await res.json();
      if (res.ok) onUpdated();
      else setError(data.error || 'Erro ao atualizar campanha.');
    } catch {
      setError('Erro de conexão. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        zIndex: 1000,
        position: 'fixed',
        inset: 0,
      }}
    >
      <div
        className="modal-content"
        style={{
          width: '100%',
          maxWidth: '600px',
          background: 'linear-gradient(145deg, #1C1E21, #101114)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '24px',
          padding: '1.75rem',
          boxShadow:
            '5px 5px 8px rgba(0, 0, 0, 0.65), -3px -3px 6px rgba(255, 255, 255, 0.06)',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '1.5rem',
          }}
        >
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '12px',
                background: 'rgba(245, 158, 11, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Flame style={{ color: '#f59e0b' }} size={20} />
            </div>
            <div>
              <h3
                style={{
                  margin: 0,
                  fontSize: '1.15rem',
                  color: '#fff',
                  fontWeight: 800,
                }}
              >
                Editar Ciclo de Aquecimento
              </h3>
              <p
                style={{
                  margin: '2px 0 0 0',
                  fontSize: '0.78rem',
                  color: 'rgba(255, 255, 255, 0.4)',
                }}
              >
                Instância de origem:{' '}
                <strong style={{ color: '#f59e0b' }}>{sourceInstance}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.06)',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'white',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {loading ? (
          <div
            style={{
              textAlign: 'center',
              padding: '3rem 1rem',
              color: 'rgba(255, 255, 255, 0.5)',
              fontSize: '0.9rem',
            }}
          >
            Carregando dados da campanha...
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
          >
            <EditWarmupScheduleFields form={form} onPatch={patchForm} />

            <EditWarmupMaintenanceSection
              continuousMode={form.continuousMode}
              onContinuousModeChange={(continuousMode) =>
                patchForm({ continuousMode })
              }
              maxMsgsPerDay={form.maxMsgsPerDay}
              onMaxMsgsAndTodayChange={(val) =>
                patchForm(
                  form.currentDay >= form.totalDays
                    ? { maxMsgsPerDay: val, targetMsgsToday: val }
                    : { maxMsgsPerDay: val }
                )
              }
            />

            {error && (
              <div
                style={{
                  color: '#ef4444',
                  fontSize: '0.82rem',
                  padding: '0.65rem 0.85rem',
                  background: 'rgba(239,68,68,0.1)',
                  border: '1px solid rgba(239,68,68,0.2)',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <div
              style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}
            >
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'transparent',
                  borderRadius: '10px',
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  border: 'none',
                  background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
                  borderRadius: '10px',
                  color: '#fff',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 12px rgba(245, 158, 11, 0.2)',
                  transition: 'opacity 0.2s',
                }}
              >
                {saving ? (
                  <>Salvando...</>
                ) : (
                  <>
                    <Save size={16} />
                    Salvar Alterações
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
