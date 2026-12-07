import React from 'react';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import type {
  CampaignCompanyOption,
  CampaignGroupOption,
  CampaignSegmentOption,
  CampaignTemplateOption,
} from './campaigns-types';
import { CampaignFollowUpSection } from './CampaignFollowUpSection';

interface CampaignGeneralInfoFieldsProps {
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
}

export function CampaignGeneralInfoFields({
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
}: CampaignGeneralInfoFieldsProps) {
  const selTmpl = templates.find((t) => t.id === templateId);

  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.05)',
        borderRadius: '10px',
        padding: '1.2rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      <div
        style={{
          fontSize: '0.88rem',
          fontWeight: 700,
          color: '#f1f5f9',
          borderBottom: '1px solid rgba(255,255,255,0.05)',
          paddingBottom: '0.5rem',
          marginBottom: '0.2rem',
        }}
      >
        📋 Informações Gerais
      </div>

      <div className="form-group">
        <label
          className="form-label"
          style={{
            fontWeight: 600,
            fontSize: '0.8rem',
            color: '#e2e8f0',
            marginBottom: '0.4rem',
            display: 'block',
          }}
        >
          Nome da Campanha *
        </label>
        <input
          type="text"
          className="input-control"
          placeholder="Ex: Promoção de Domingo"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          required
          style={{ width: '100%' }}
        />
      </div>

      <div className="form-group">
        <label
          className="form-label"
          style={{
            fontWeight: 600,
            fontSize: '0.8rem',
            color: '#e2e8f0',
            marginBottom: '0.4rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>🏢 Empresa / Base de Conhecimento IA *</span>
          <Link
            href="/companies"
            target="_blank"
            style={{
              color: '#3b82f6',
              fontSize: '0.7rem',
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            + Gerenciar Empresas
          </Link>
        </label>
        <select
          className="input-control"
          value={companyId}
          onChange={(e) => onCompanyIdChange(e.target.value)}
          required
          style={{ width: '100%' }}
        >
          {companies.length === 0 ? (
            <option value="">Carregando empresas...</option>
          ) : (
            companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.segment ? `(${c.segment})` : ''}{' '}
                {c.isDefault ? '⭐ Padrão' : ''}
              </option>
            ))
          )}
        </select>
        <span
          style={{
            fontSize: '0.65rem',
            color: '#94a3b8',
            marginTop: '0.25rem',
            display: 'block',
          }}
        >
          A IA usará os dados (produtos, FAQ, preços) desta empresa para atender
          as respostas dos clientes.
        </span>
      </div>

      <div className="form-group">
        <label
          className="form-label"
          style={{
            fontWeight: 600,
            fontSize: '0.8rem',
            color: '#e2e8f0',
            marginBottom: '0.4rem',
            display: 'block',
          }}
        >
          Destinatários *
        </label>
        <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '0.6rem' }}>
          {(['GROUP', 'SEGMENT'] as const).map((t) => (
            <label
              key={t}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.82rem',
                cursor: 'pointer',
                color: '#94a3b8',
                userSelect: 'none',
              }}
            >
              <input
                type="radio"
                name="targetType"
                value={t}
                checked={targetType === t}
                onChange={() => onTargetTypeChange(t)}
                style={{ accentColor: '#3b82f6' }}
              />
              {t === 'GROUP' ? 'Grupo Estático' : 'Segmentação Dinâmica'}
            </label>
          ))}
        </div>
        {targetType === 'GROUP' ? (
          <select
            className="input-control"
            value={groupId}
            onChange={(e) => onGroupIdChange(e.target.value)}
            required
            style={{ width: '100%' }}
          >
            {groups.length === 0 ? (
              <option value="">Crie um grupo primeiro!</option>
            ) : (
              groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g._count?.contacts || 0} contatos)
                </option>
              ))
            )}
          </select>
        ) : (
          <select
            className="input-control"
            value={segmentId}
            onChange={(e) => onSegmentIdChange(e.target.value)}
            required
            style={{ width: '100%' }}
          >
            {segments.length === 0 ? (
              <option value="">Crie uma segmentação primeiro!</option>
            ) : (
              segments.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))
            )}
          </select>
        )}
      </div>

      <div className="form-group">
        <label
          className="form-label"
          style={{
            fontWeight: 600,
            fontSize: '0.8rem',
            color: '#e2e8f0',
            marginBottom: '0.4rem',
            display: 'block',
          }}
        >
          Mensagem Base (Template) *
        </label>
        <select
          className="input-control"
          value={templateId}
          onChange={(e) => onTemplateIdChange(e.target.value)}
          required
          style={{ width: '100%' }}
        >
          {templates.length === 0 ? (
            <option value="">Crie um template primeiro!</option>
          ) : (
            templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.enableHook ? '🛡️ (2 Etapas)' : ''}
              </option>
            ))
          )}
        </select>
        {selTmpl?.enableHook && (
          <div
            style={{
              marginTop: '0.5rem',
              padding: '0.5rem 0.75rem',
              borderRadius: '6px',
              background: 'rgba(59, 130, 246,0.08)',
              border: '1px solid rgba(59, 130, 246,0.25)',
              fontSize: '0.725rem',
              color: '#3b82f6',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <Shield size={13} />
            <span>
              <strong>Proteção Anti-Ban Ativa:</strong> Envia saudação curta
              primeiro (
              {selTmpl.hookMode === 'ON_REPLY'
                ? 'aguarda resposta'
                : `após ${selTmpl.hookDelay || 15}s`}
              ).
            </span>
          </div>
        )}
      </div>

      <CampaignFollowUpSection
        templateId={templateId}
        templates={templates}
        followUpEnabled={followUpEnabled}
        onFollowUpEnabledChange={onFollowUpEnabledChange}
        followUpTemplateId={followUpTemplateId}
        onFollowUpTemplateIdChange={onFollowUpTemplateIdChange}
        followUpDelayHours={followUpDelayHours}
        onFollowUpDelayHoursChange={onFollowUpDelayHoursChange}
      />
    </div>
  );
}
