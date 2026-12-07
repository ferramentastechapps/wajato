'use client';

import React, { useState, useEffect } from 'react';
import {
  CUSTOM_CONTEXT_DEFAULT,
  ContextPreset,
  Intensity,
  WarmupGroupOption,
  WarmupInstanceOption,
  buildWarmupSubmitPayload,
  validateWarmupStepOne,
} from '@/components/warmup/warmup-presets';
import { WarmupModalHeader } from '@/components/warmup/WarmupModalHeader';
import { WarmupStepOneFields } from '@/components/warmup/WarmupStepOneFields';
import { WarmupStepTwoFields } from '@/components/warmup/WarmupStepTwoFields';

interface Props {
  initialSourceInstance?: string;
  onClose: () => void;
  onCreated: () => void;
}

export default function CreateWarmupModal({
  initialSourceInstance,
  onClose,
  onCreated,
}: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [instances, setInstances] = useState<WarmupInstanceOption[]>([]);

  const [name, setName] = useState('');
  const [sourceInstance, setSourceInstance] = useState(
    initialSourceInstance || ''
  );
  const [targetInstance, setTargetInstance] = useState('');

  const [enableChat, setEnableChat] = useState(true);
  const [enableStatus, setEnableStatus] = useState(false);
  const [enableGroup, setEnableGroup] = useState(false);

  const [targetPhonesInput, setTargetPhonesInput] = useState('');
  const [statusFrequency, setStatusFrequency] = useState(2);
  const [statusType, setStatusType] = useState<'text' | 'image' | 'random'>(
    'random'
  );
  const [targetGroupInput, setTargetGroupInput] = useState('');

  const [contextPreset, setContextPreset] = useState<ContextPreset>('friend');
  const [customContextInput, setCustomContextInput] = useState(
    CUSTOM_CONTEXT_DEFAULT
  );
  const [intensity, setIntensity] = useState<Intensity>('soft');
  const [continuousMode, setContinuousMode] = useState(true);
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour] = useState(22);
  const [startDay, setStartDay] = useState(1);
  const [error, setError] = useState('');
  const [groups, setGroups] = useState<WarmupGroupOption[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [showManualJid, setShowManualJid] = useState(false);

  useEffect(() => {
    fetch('/api/whatsapp/connect')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : data.instances || [];
        setInstances(list.filter((i: any) => i.status === 'CONNECTED'));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (enableGroup && sourceInstance) {
      setLoadingGroups(true);
      setError('');
      setTargetGroupInput('');
      setGroups([]);
      setShowManualJid(false);
      fetch(`/api/whatsapp/instances/${sourceInstance}/groups`)
        .then((r) => r.json())
        .then((data) => {
          if (data.success) {
            setGroups(data.groups || []);
            if (!data.groups || data.groups.length === 0)
              setShowManualJid(true);
          } else {
            setError(
              data.error || 'Erro ao carregar os grupos desta instância.'
            );
            setShowManualJid(true);
          }
        })
        .catch(() => {
          setError('Erro de conexão ao buscar grupos.');
          setShowManualJid(true);
        })
        .finally(() => setLoadingGroups(false));
    } else {
      setGroups([]);
    }
  }, [enableGroup, sourceInstance]);

  const handleAdvanceStep = () => {
    const validationError = validateWarmupStepOne({
      sourceInstance,
      enableChat,
      enableGroup,
      enableStatus,
      targetInstance,
      targetPhonesInput,
      targetGroupInput,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    setStep(2);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const built = buildWarmupSubmitPayload({
      name,
      sourceInstance,
      targetInstance,
      instances,
      enableChat,
      enableGroup,
      enableStatus,
      targetPhonesInput,
      targetGroupInput,
      contextPreset,
      customContextInput,
      intensity,
      startHour,
      endHour,
      startDay,
      statusFrequency,
      statusType,
      continuousMode,
    });
    if (built.error || !built.payload) {
      setError(built.error || 'Dados inválidos.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/warmup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(built.payload),
      });
      const data = await res.json();
      if (res.ok) onCreated();
      else setError(data.error || 'Erro ao criar campanha de aquecimento.');
    } catch {
      setError('Erro de conexão. Tente novamente.');
    } finally {
      setLoading(false);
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
          maxWidth: '620px',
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
        <WarmupModalHeader step={step} onClose={onClose} />

        <form onSubmit={handleSubmit}>
          {step === 1 && (
            <WarmupStepOneFields
              name={name}
              onNameChange={setName}
              instances={instances}
              sourceInstance={sourceInstance}
              onSourceInstanceChange={setSourceInstance}
              targetInstance={targetInstance}
              onTargetInstanceChange={setTargetInstance}
              enableChat={enableChat}
              onEnableChatChange={setEnableChat}
              targetPhonesInput={targetPhonesInput}
              onTargetPhonesInputChange={setTargetPhonesInput}
              enableStatus={enableStatus}
              onEnableStatusChange={setEnableStatus}
              statusFrequency={statusFrequency}
              onStatusFrequencyChange={setStatusFrequency}
              statusType={statusType}
              onStatusTypeChange={setStatusType}
              enableGroup={enableGroup}
              onEnableGroupChange={setEnableGroup}
              targetGroupInput={targetGroupInput}
              onTargetGroupInputChange={setTargetGroupInput}
              groups={groups}
              loadingGroups={loadingGroups}
              showManualJid={showManualJid}
              onToggleManualJid={() => setShowManualJid((prev) => !prev)}
              error={error}
              onNextStep={handleAdvanceStep}
            />
          )}

          {step === 2 && (
            <WarmupStepTwoFields
              contextPreset={contextPreset}
              onContextPresetChange={setContextPreset}
              customContextInput={customContextInput}
              onCustomContextInputChange={setCustomContextInput}
              intensity={intensity}
              onIntensityChange={setIntensity}
              startHour={startHour}
              onStartHourChange={setStartHour}
              endHour={endHour}
              onEndHourChange={setEndHour}
              startDay={startDay}
              onStartDayChange={setStartDay}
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
