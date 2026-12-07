import React from 'react';
import {
  WARMUP_MODE_CARD_STYLE,
  WARMUP_SUB_INPUT_STYLE,
  WarmupGroupOption,
} from '@/components/warmup/warmup-presets';

interface WarmupGroupModeCardProps {
  sourceInstance: string;
  enableGroup: boolean;
  onEnableGroupChange: (val: boolean) => void;
  targetGroupInput: string;
  onTargetGroupInputChange: (val: string) => void;
  groups: WarmupGroupOption[];
  loadingGroups: boolean;
  showManualJid: boolean;
  onToggleManualJid: () => void;
}

const OPTION_BG = { background: '#101114' };

export function WarmupGroupModeCard({
  sourceInstance,
  enableGroup,
  onEnableGroupChange,
  targetGroupInput,
  onTargetGroupInputChange,
  groups,
  loadingGroups,
  showManualJid,
  onToggleManualJid,
}: WarmupGroupModeCardProps) {
  return (
    <div style={WARMUP_MODE_CARD_STYLE}>
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          cursor: 'pointer',
          fontWeight: 700,
          color: '#fff',
          fontSize: '0.85rem',
        }}
      >
        <input
          type="checkbox"
          checked={enableGroup}
          onChange={(e) => onEnableGroupChange(e.target.checked)}
          style={{ accentColor: '#f59e0b', width: '16px', height: '16px' }}
        />
        👥 Participar de Grupo de WhatsApp
      </label>

      {enableGroup && (
        <div style={{ marginTop: '0.75rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '0.3rem',
            }}
          >
            <label
              style={{
                fontSize: '0.75rem',
                color: 'rgba(255,255,255,0.6)',
                margin: 0,
              }}
            >
              Grupo de Destino
            </label>
            {sourceInstance && (
              <button
                type="button"
                onClick={onToggleManualJid}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#f59e0b',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  padding: 0,
                }}
              >
                {showManualJid ? 'Selecionar da Lista' : 'Digitar JID Manual'}
              </button>
            )}
          </div>

          {!sourceInstance ? (
            <div
              style={{
                padding: '0.5rem',
                background: 'rgba(255,255,255,0.02)',
                border: '1px dashed rgba(255,255,255,0.1)',
                borderRadius: '8px',
                color: 'rgba(255,255,255,0.4)',
                fontSize: '0.78rem',
                textAlign: 'center',
              }}
            >
              ⚠️ Selecione uma Instância de Origem conectada primeiro.
            </div>
          ) : loadingGroups ? (
            <div
              style={{
                padding: '0.5rem',
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '8px',
                color: 'rgba(255,255,255,0.6)',
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                justifyContent: 'center',
              }}
            >
              <span
                className="spinner"
                style={{
                  width: '10px',
                  height: '10px',
                  border: '2px solid rgba(255,255,255,0.2)',
                  borderTopColor: '#f59e0b',
                  borderRadius: '50%',
                  display: 'inline-block',
                  animation: 'spin 1s linear infinite',
                }}
              />
              Buscando grupos no WhatsApp...
            </div>
          ) : showManualJid ? (
            <input
              type="text"
              className="form-input"
              required={enableGroup}
              value={targetGroupInput}
              onChange={(e) => onTargetGroupInputChange(e.target.value)}
              placeholder="Ex: 12036302839201@g.us"
              style={{
                ...WARMUP_SUB_INPUT_STYLE,
                padding: '0.65rem',
                fontSize: '0.82rem',
              }}
            />
          ) : groups.length === 0 ? (
            <div
              style={{
                padding: '0.5rem',
                background: 'rgba(255,255,255,0.02)',
                border: '1px dashed rgba(239,68,68,0.2)',
                borderRadius: '8px',
                color: 'rgba(255,255,255,0.5)',
                fontSize: '0.78rem',
                textAlign: 'center',
              }}
            >
              Nenhum grupo encontrado nesta instância.
              <button
                type="button"
                onClick={onToggleManualJid}
                style={{
                  display: 'block',
                  margin: '4px auto 0',
                  background: '#f59e0b22',
                  border: '1px solid #f59e0b44',
                  color: '#f59e0b',
                  fontSize: '0.7rem',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                Digitar JID Manualmente
              </button>
            </div>
          ) : (
            <select
              className="form-input"
              value={targetGroupInput}
              onChange={(e) => onTargetGroupInputChange(e.target.value)}
              required={enableGroup}
              style={{
                ...WARMUP_SUB_INPUT_STYLE,
                padding: '0.65rem',
                fontSize: '0.82rem',
              }}
            >
              <option value="" style={OPTION_BG}>
                Selecione um grupo...
              </option>
              {groups.map((g) => (
                <option key={g.id} value={g.id} style={OPTION_BG}>
                  👥 {g.subject}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}
