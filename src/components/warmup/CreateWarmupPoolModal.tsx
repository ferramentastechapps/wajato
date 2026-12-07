'use client';

import React, { useState, useEffect } from 'react';
import { X, Flame } from 'lucide-react';
import {
  INTENSITY_CONFIG,
  Intensity,
  WarmupInstanceOption,
} from '@/components/warmup/warmup-presets';
import { WarmupPoolStepOne } from '@/components/warmup/WarmupPoolStepOne';
import { WarmupPoolStepTwo } from '@/components/warmup/WarmupPoolStepTwo';

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

export default function CreateWarmupPoolModal({ onClose, onCreated }: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [instances, setInstances] = useState<WarmupInstanceOption[]>([]);

  const [name, setName] = useState('');
  const [selectedInstances, setSelectedInstances] = useState<string[]>([]);
  const [intensity, setIntensity] = useState<Intensity>('soft');
  const [continuousMode, setContinuousMode] = useState(true);
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour] = useState(22);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/whatsapp/connect')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : data.instances || [];
        setInstances(list.filter((i: any) => i.status === 'CONNECTED'));
      })
      .catch(() => {});
  }, []);

  const handleCheckboxChange = (instanceName: string) => {
    setSelectedInstances((prev) =>
      prev.includes(instanceName)
        ? prev.filter((item) => item !== instanceName)
        : [...prev, instanceName]
    );
  };

  const handleNextStep = () => {
    if (name && selectedInstances.length >= 2) {
      setError('');
      setStep(2);
    } else {
      setError('Preencha o nome e escolha pelo menos 2 instâncias.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Nome do pool é obrigatório.');
      return;
    }

    if (selectedInstances.length < 2) {
      setError('Selecione pelo menos 2 instâncias conectadas.');
      return;
    }

    if (startHour >= endHour) {
      setError('Hora de início deve ser menor que hora de fim.');
      return;
    }

    setLoading(true);
    const config = INTENSITY_CONFIG[intensity];

    try {
      const res = await fetch('/api/warmup/pools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          instanceNames: selectedInstances,
          totalDays: config.days,
          initialMsgsPerDay: config.initial,
          maxMsgsPerDay: config.max,
          continuousMode,
          startHour,
          endHour,
        }),
      });

      const data = await res.json();
      if (res.ok) onCreated();
      else setError(data.error || 'Erro ao criar grupo de aquecimento.');
    } catch {
      setError('Erro de conexão. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '520px' }}>
        <div className="modal-header">
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #3b82f6, #06b6d4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Flame size={18} color="white" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>
                Novo Grupo de Aquecimento Mútuo
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.75rem',
                  color: 'rgba(255,255,255,0.5)',
                }}
              >
                Passo {step} de 2
              </p>
            </div>
          </div>
          <button className="btn-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div
          style={{
            height: 3,
            background: 'rgba(255,255,255,0.1)',
            margin: '1rem 0',
            borderRadius: 2,
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${step * 50}%`,
              background: 'linear-gradient(90deg, #3b82f6, #06b6d4)',
              borderRadius: 2,
              transition: 'width 0.3s ease',
            }}
          />
        </div>

        <form onSubmit={handleSubmit}>
          {step === 1 && (
            <WarmupPoolStepOne
              name={name}
              onNameChange={setName}
              instances={instances}
              selectedInstances={selectedInstances}
              onToggleInstance={handleCheckboxChange}
              error={error}
              onNext={handleNextStep}
            />
          )}

          {step === 2 && (
            <WarmupPoolStepTwo
              intensity={intensity}
              onIntensityChange={setIntensity}
              startHour={startHour}
              onStartHourChange={setStartHour}
              endHour={endHour}
              onEndHourChange={setEndHour}
              continuousMode={continuousMode}
              onContinuousModeChange={setContinuousMode}
              error={error}
              loading={loading}
              onBack={() => setStep(1)}
            />
          )}
        </form>
      </div>
    </div>
  );
}
