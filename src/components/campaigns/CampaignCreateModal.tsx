import React from 'react';
import { X, AlertCircle } from 'lucide-react';
import {
  type CampaignCompanyOption,
  type CampaignGroupOption,
  type CampaignInstanceOption,
  type CampaignSegmentOption,
  type CampaignTemplateOption,
  type DELAY_PRESETS,
  type HourPresetId,
  type WeekendHours,
} from './campaigns-types';
import { CampaignGeneralInfoFields } from './CampaignGeneralInfoFields';
import { CampaignInstancesSelector } from './CampaignInstancesSelector';
import { CampaignScheduleAntiBanFields } from './CampaignScheduleAntiBanFields';
import { CampaignCreatePreviewPane } from './CampaignCreatePreviewPane';

interface CampaignCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  errorMsg: string;
  name: string;
  onNameChange: (v: string) => void;
  companyId: string;
  onCompanyIdChange: (v: string) => void;
  companies: CampaignCompanyOption[];
  targetType: 'GROUP' | 'SEGMENT';
  onTargetTypeChange: (t: 'GROUP' | 'SEGMENT') => void;
  groupId: string;
  onGroupIdChange: (v: string) => void;
  groups: CampaignGroupOption[];
  segmentId: string;
  onSegmentIdChange: (v: string) => void;
  segments: CampaignSegmentOption[];
  templateId: string;
  onTemplateIdChange: (v: string) => void;
  templates: CampaignTemplateOption[];
  followUpEnabled: boolean;
  onFollowUpEnabledChange: (v: boolean) => void;
  followUpTemplateId: string;
  onFollowUpTemplateIdChange: (v: string) => void;
  followUpDelayHours: number;
  onFollowUpDelayHoursChange: (v: number) => void;
  instanceMode: 'AUTO_MATURE' | 'SPECIFIC';
  onInstanceModeChange: (m: 'AUTO_MATURE' | 'SPECIFIC') => void;
  instances: CampaignInstanceOption[];
  selectedInstances: string[];
  onToggleInstance: (name: string) => void;
  delayMin: number;
  onDelayMinChange: (v: number) => void;
  delayMax: number;
  onDelayMaxChange: (v: number) => void;
  delayPreset: string;
  onDelayPresetChange: (preset: (typeof DELAY_PRESETS)[0]) => void;
  onDelayPresetCustom: () => void;
  risk: number;
  riskColor: string;
  riskLabel: string;
  batchSize: number;
  batchPresetIdx: number;
  onBatchPresetChange: (idx: number) => void;
  hourPreset: HourPresetId;
  onHourPresetSelect: (id: HourPresetId, start: number, end: number) => void;
  startHour: number;
  onStartHourChange: (v: number) => void;
  endHour: number;
  onEndHourChange: (v: number) => void;
  allowedDays: number[];
  onAllowedDaysChange: (days: number[]) => void;
  weekendHours: WeekendHours;
  onWeekendHoursChange: (v: WeekendHours) => void;
  isScheduled: boolean;
  onIsScheduledChange: (v: boolean) => void;
  scheduledAt: string;
  onScheduledAtChange: (v: string) => void;
  selectedTemplate?: CampaignTemplateOption;
  previewText: string;
  onRegeneratePreview: () => void;
  contactsCount: number;
  est: { min: string; max: string } | null;
}

export function CampaignCreateModal({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  errorMsg,
  name,
  onNameChange,
  companyId,
  onCompanyIdChange,
  companies,
  targetType,
  onTargetTypeChange,
  groupId,
  onGroupIdChange,
  groups,
  segmentId,
  onSegmentIdChange,
  segments,
  templateId,
  onTemplateIdChange,
  templates,
  followUpEnabled,
  onFollowUpEnabledChange,
  followUpTemplateId,
  onFollowUpTemplateIdChange,
  followUpDelayHours,
  onFollowUpDelayHoursChange,
  instanceMode,
  onInstanceModeChange,
  instances,
  selectedInstances,
  onToggleInstance,
  delayMin,
  onDelayMinChange,
  delayMax,
  onDelayMaxChange,
  delayPreset,
  onDelayPresetChange,
  onDelayPresetCustom,
  risk,
  riskColor,
  riskLabel,
  batchSize,
  batchPresetIdx,
  onBatchPresetChange,
  hourPreset,
  onHourPresetSelect,
  startHour,
  onStartHourChange,
  endHour,
  onEndHourChange,
  allowedDays,
  onAllowedDaysChange,
  weekendHours,
  onWeekendHoursChange,
  isScheduled,
  onIsScheduledChange,
  scheduledAt,
  onScheduledAtChange,
  selectedTemplate,
  previewText,
  onRegeneratePreview,
  contactsCount,
  est,
}: CampaignCreateModalProps) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 1000 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '1080px',
          width: '95vw',
          animation: 'modalIn 0.22s cubic-bezier(0.16,1,0.3,1)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div
          className="modal-header"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
        >
          <h3
            className="modal-title"
            style={{
              fontSize: '1.2rem',
              fontWeight: 700,
              color: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            🚀 Configurar Campanha de Disparos
          </h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <form onSubmit={onSubmit}>
          <div
            className="modal-body"
            style={{
              display: 'grid',
              gridTemplateColumns: '1.25fr 1fr',
              gap: '1.5rem',
              padding: '1.5rem',
              alignItems: 'start',
              maxHeight: '80vh',
              overflow: 'hidden',
            }}
          >
            {/* COLUNA 1: DADOS DO FORMULÁRIO */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1.2rem',
                maxHeight: '74vh',
                overflowY: 'auto',
                paddingRight: '0.6rem',
              }}
            >
              {errorMsg && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    backgroundColor: 'rgba(239,68,68,0.1)',
                    border: '1px solid rgba(239,68,68,0.2)',
                    color: '#ef4444',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.8125rem',
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <CampaignGeneralInfoFields
                name={name}
                onNameChange={onNameChange}
                companyId={companyId}
                onCompanyIdChange={onCompanyIdChange}
                companies={companies}
                targetType={targetType}
                onTargetTypeChange={onTargetTypeChange}
                groupId={groupId}
                onGroupIdChange={onGroupIdChange}
                groups={groups}
                segmentId={segmentId}
                onSegmentIdChange={onSegmentIdChange}
                segments={segments}
                templateId={templateId}
                onTemplateIdChange={onTemplateIdChange}
                templates={templates}
                followUpEnabled={followUpEnabled}
                onFollowUpEnabledChange={onFollowUpEnabledChange}
                followUpTemplateId={followUpTemplateId}
                onFollowUpTemplateIdChange={onFollowUpTemplateIdChange}
                followUpDelayHours={followUpDelayHours}
                onFollowUpDelayHoursChange={onFollowUpDelayHoursChange}
              />

              <CampaignInstancesSelector
                instanceMode={instanceMode}
                onInstanceModeChange={onInstanceModeChange}
                instances={instances}
                selectedInstances={selectedInstances}
                onToggleInstance={onToggleInstance}
              />

              <CampaignScheduleAntiBanFields
                delayMin={delayMin}
                onDelayMinChange={onDelayMinChange}
                delayMax={delayMax}
                onDelayMaxChange={onDelayMaxChange}
                delayPreset={delayPreset}
                onDelayPresetChange={onDelayPresetChange}
                onDelayPresetCustom={onDelayPresetCustom}
                risk={risk}
                riskColor={riskColor}
                riskLabel={riskLabel}
                batchPresetIdx={batchPresetIdx}
                onBatchPresetChange={onBatchPresetChange}
                hourPreset={hourPreset}
                onHourPresetSelect={onHourPresetSelect}
                startHour={startHour}
                onStartHourChange={onStartHourChange}
                endHour={endHour}
                onEndHourChange={onEndHourChange}
                allowedDays={allowedDays}
                onAllowedDaysChange={onAllowedDaysChange}
                weekendHours={weekendHours}
                onWeekendHoursChange={onWeekendHoursChange}
                isScheduled={isScheduled}
                onIsScheduledChange={onIsScheduledChange}
                scheduledAt={scheduledAt}
                onScheduledAtChange={onScheduledAtChange}
              />
            </div>

            {/* COLUNA 2: PREVIEW E ESTIMATIVAS */}
            <CampaignCreatePreviewPane
              templates={templates}
              selectedTemplate={selectedTemplate}
              previewText={previewText}
              onRegeneratePreview={onRegeneratePreview}
              delayMin={delayMin}
              delayMax={delayMax}
              batchSize={batchSize}
              riskColor={riskColor}
              riskLabel={riskLabel}
              contactsCount={contactsCount}
              est={est}
            />
          </div>

          <div
            className="modal-footer"
            style={{
              borderTop: '1px solid rgba(255,255,255,0.08)',
              padding: '1rem 1.5rem',
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                isSubmitting ||
                (targetType === 'GROUP' && groups.length === 0) ||
                (targetType === 'SEGMENT' && segments.length === 0) ||
                templates.length === 0
              }
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              {'🚀 Criar Campanha'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
