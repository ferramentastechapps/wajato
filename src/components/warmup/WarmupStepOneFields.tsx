import React from 'react';
import {
  WARMUP_INPUT_STYLE,
  WARMUP_SECTION_LABEL_STYLE,
  WarmupGroupOption,
  WarmupInstanceOption,
} from '@/components/warmup/warmup-presets';
import { WarmupChatAndStatusCards } from '@/components/warmup/WarmupChatAndStatusCards';
import { WarmupGroupModeCard } from '@/components/warmup/WarmupGroupModeCard';

interface WarmupStepOneFieldsProps {
  name: string;
  onNameChange: (val: string) => void;
  instances: WarmupInstanceOption[];
  sourceInstance: string;
  onSourceInstanceChange: (val: string) => void;
  targetInstance: string;
  onTargetInstanceChange: (val: string) => void;
  enableChat: boolean;
  onEnableChatChange: (val: boolean) => void;
  targetPhonesInput: string;
  onTargetPhonesInputChange: (val: string) => void;
  enableStatus: boolean;
  onEnableStatusChange: (val: boolean) => void;
  statusFrequency: number;
  onStatusFrequencyChange: (val: number) => void;
  statusType: 'text' | 'image' | 'random';
  onStatusTypeChange: (val: 'text' | 'image' | 'random') => void;
  enableGroup: boolean;
  onEnableGroupChange: (val: boolean) => void;
  targetGroupInput: string;
  onTargetGroupInputChange: (val: string) => void;
  groups: WarmupGroupOption[];
  loadingGroups: boolean;
  showManualJid: boolean;
  onToggleManualJid: () => void;
  error: string;
  onNextStep: () => void;
}

const OPTION_BG = { background: '#101114' };

export function WarmupStepOneFields(props: WarmupStepOneFieldsProps) {
  const {
    name,
    onNameChange,
    instances,
    sourceInstance,
    onSourceInstanceChange,
    targetInstance,
    onTargetInstanceChange,
    error,
    onNextStep,
  } = props;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <div>
        <label style={WARMUP_SECTION_LABEL_STYLE}>Nome do Ciclo</label>
        <input
          type="text"
          className="form-input"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Ex: Maturação Chip Principal"
          style={WARMUP_INPUT_STYLE}
        />
      </div>

      <div
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}
      >
        <div>
          <label style={WARMUP_SECTION_LABEL_STYLE}>Origem (Instância) *</label>
          {instances.length > 0 ? (
            <select
              className="form-input"
              value={sourceInstance}
              onChange={(e) => onSourceInstanceChange(e.target.value)}
              required
              style={WARMUP_INPUT_STYLE}
            >
              <option value="" style={OPTION_BG}>
                Selecione...
              </option>
              {instances.map((inst) => (
                <option key={inst.name} value={inst.name} style={OPTION_BG}>
                  {inst.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              className="form-input"
              required
              value={sourceInstance}
              onChange={(e) => onSourceInstanceChange(e.target.value)}
              placeholder="Ex: wajato-session-1"
              style={WARMUP_INPUT_STYLE}
            />
          )}
        </div>

        <div>
          <label style={WARMUP_SECTION_LABEL_STYLE}>
            Resposta (Bidirecional)
          </label>
          {instances.length > 1 ? (
            <select
              className="form-input"
              value={targetInstance}
              onChange={(e) => onTargetInstanceChange(e.target.value)}
              style={WARMUP_INPUT_STYLE}
            >
              <option value="" style={OPTION_BG}>
                Sem resposta (Unidirecional)
              </option>
              {instances
                .filter((i) => i.name !== sourceInstance)
                .map((inst) => (
                  <option key={inst.name} value={inst.name} style={OPTION_BG}>
                    {inst.name}
                  </option>
                ))}
            </select>
          ) : (
            <input
              type="text"
              className="form-input"
              value={targetInstance}
              onChange={(e) => onTargetInstanceChange(e.target.value)}
              placeholder="Ex: wajato-session-2 (opcional)"
              style={WARMUP_INPUT_STYLE}
            />
          )}
        </div>
      </div>

      <div>
        <label
          style={{ ...WARMUP_SECTION_LABEL_STYLE, marginBottom: '0.5rem' }}
        >
          Modos de Aquecimento
        </label>
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
        >
          <WarmupChatAndStatusCards
            targetInstance={targetInstance}
            enableChat={props.enableChat}
            onEnableChatChange={props.onEnableChatChange}
            targetPhonesInput={props.targetPhonesInput}
            onTargetPhonesInputChange={props.onTargetPhonesInputChange}
            enableStatus={props.enableStatus}
            onEnableStatusChange={props.onEnableStatusChange}
            statusFrequency={props.statusFrequency}
            onStatusFrequencyChange={props.onStatusFrequencyChange}
            statusType={props.statusType}
            onStatusTypeChange={props.onStatusTypeChange}
          />

          <WarmupGroupModeCard
            sourceInstance={sourceInstance}
            enableGroup={props.enableGroup}
            onEnableGroupChange={props.onEnableGroupChange}
            targetGroupInput={props.targetGroupInput}
            onTargetGroupInputChange={props.onTargetGroupInputChange}
            groups={props.groups}
            loadingGroups={props.loadingGroups}
            showManualJid={props.showManualJid}
            onToggleManualJid={props.onToggleManualJid}
          />
        </div>
      </div>

      {error && (
        <div
          style={{
            color: '#ef4444',
            fontSize: '0.82rem',
            padding: '0.65rem 0.85rem',
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: '8px',
          }}
        >
          ⚠️ {error}
        </div>
      )}

      <button
        type="button"
        className="btn btn-primary"
        style={{
          marginTop: '0.5rem',
          width: '100%',
          padding: '0.85rem',
          fontWeight: 700,
          background: 'linear-gradient(135deg, #10b981, #059669)',
          border: 'none',
          borderRadius: '10px',
          color: '#fff',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          boxShadow: '0 4px 12px rgba(16, 185, 129, 0.2)',
        }}
        onClick={onNextStep}
      >
        Configurar Persona & Horários →
      </button>
    </div>
  );
}
