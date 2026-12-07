import React from 'react';
import {
  WARMUP_MODE_CARD_STYLE,
  WARMUP_SUB_INPUT_STYLE,
} from '@/components/warmup/warmup-presets';

const OPTION_BG = { background: '#101114' };

interface WarmupChatAndStatusCardsProps {
  targetInstance: string;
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
}

export function WarmupChatAndStatusCards({
  targetInstance,
  enableChat,
  onEnableChatChange,
  targetPhonesInput,
  onTargetPhonesInputChange,
  enableStatus,
  onEnableStatusChange,
  statusFrequency,
  onStatusFrequencyChange,
  statusType,
  onStatusTypeChange,
}: WarmupChatAndStatusCardsProps) {
  return (
    <>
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
            checked={enableChat}
            onChange={(e) => onEnableChatChange(e.target.checked)}
            style={{ accentColor: '#f59e0b', width: '16px', height: '16px' }}
          />
          💬 Conversar com Contatos Externos (1 a 10 números)
        </label>

        {enableChat && (
          <div style={{ marginTop: '0.75rem' }}>
            <label
              style={{
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.6)',
                marginBottom: '0.3rem',
                display: 'block',
              }}
            >
              {targetInstance
                ? `Lista de números adicionais de destino (opcional — o número de ${targetInstance} é usado automaticamente)`
                : 'Lista de números de destino (um por linha com DDI, ex: 5511999999999)'}
            </label>
            <textarea
              className="form-input"
              required={enableChat && !targetInstance}
              rows={3}
              value={targetPhonesInput}
              onChange={(e) => onTargetPhonesInputChange(e.target.value)}
              placeholder={
                targetInstance
                  ? `O número registrado em "${targetInstance}" será usado no diálogo bidirecional.`
                  : '5511999999999\n5511888888888\n5511777777777'
              }
              style={{
                ...WARMUP_SUB_INPUT_STYLE,
                padding: '0.65rem',
                fontFamily: 'monospace',
                resize: 'vertical',
                fontSize: '0.82rem',
              }}
            />
          </div>
        )}
      </div>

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
            checked={enableStatus}
            onChange={(e) => onEnableStatusChange(e.target.checked)}
            style={{ accentColor: '#f59e0b', width: '16px', height: '16px' }}
          />
          📖 Postar Status / Stories (com Imagens e Texto)
        </label>

        {enableStatus && (
          <div
            style={{
              marginTop: '0.75rem',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.75rem',
            }}
          >
            <div>
              <label
                style={{
                  fontSize: '0.75rem',
                  color: 'rgba(255,255,255,0.6)',
                  marginBottom: '0.3rem',
                  display: 'block',
                }}
              >
                Frequência (Postagens / Dia)
              </label>
              <select
                className="form-input"
                value={statusFrequency}
                onChange={(e) =>
                  onStatusFrequencyChange(Number(e.target.value))
                }
                style={WARMUP_SUB_INPUT_STYLE}
              >
                <option value={1} style={OPTION_BG}>
                  1 vez por dia
                </option>
                <option value={2} style={OPTION_BG}>
                  2 vezes por dia
                </option>
                <option value={3} style={OPTION_BG}>
                  3 vezes por dia
                </option>
                <option value={5} style={OPTION_BG}>
                  5 vezes por dia
                </option>
              </select>
            </div>
            <div>
              <label
                style={{
                  fontSize: '0.75rem',
                  color: 'rgba(255,255,255,0.6)',
                  marginBottom: '0.3rem',
                  display: 'block',
                }}
              >
                Tipo de Conteúdo
              </label>
              <select
                className="form-input"
                value={statusType}
                onChange={(e) =>
                  onStatusTypeChange(
                    e.target.value as 'text' | 'image' | 'random'
                  )
                }
                style={WARMUP_SUB_INPUT_STYLE}
              >
                <option value="text" style={OPTION_BG}>
                  Apenas texto
                </option>
                <option value="image" style={OPTION_BG}>
                  Texto + Imagens
                </option>
                <option value="random" style={OPTION_BG}>
                  Aleatório (Texto e Mídia)
                </option>
              </select>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
