import React from 'react';
import { Clock } from 'lucide-react';

export interface EditWarmupFormState {
  name: string;
  targetPhone: string;
  currentDay: number;
  totalDays: number;
  msgsSentToday: number;
  targetMsgsToday: number;
  startHour: number;
  endHour: number;
  customContext: string;
  initialMsgsPerDay: number;
  maxMsgsPerDay: number;
  continuousMode: boolean;
}

interface EditWarmupScheduleFieldsProps {
  form: EditWarmupFormState;
  onPatch: (patch: Partial<EditWarmupFormState>) => void;
}

const INPUT_STYLE = {
  width: '100%',
  padding: '0.65rem',
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '8px',
  color: '#fff',
  outline: 'none',
  fontSize: '0.85rem',
};

const COMPACT_INPUT_STYLE = {
  width: '100%',
  padding: '0.5rem',
  background: 'rgba(0,0,0,0.2)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '6px',
  color: '#fff',
  outline: 'none',
  fontSize: '0.8rem',
};

const FIELD_LABEL_STYLE = {
  fontSize: '0.75rem',
  fontWeight: 700,
  color: 'rgba(255, 255, 255, 0.65)',
  marginBottom: '0.4rem',
  display: 'block',
};

const SUB_LABEL_STYLE = {
  fontSize: '0.72rem',
  color: 'rgba(255,255,255,0.5)',
  marginBottom: '0.2rem',
  display: 'block',
};

export function EditWarmupScheduleFields({
  form,
  onPatch,
}: EditWarmupScheduleFieldsProps) {
  return (
    <>
      <div
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}
      >
        <div>
          <label style={FIELD_LABEL_STYLE}>Identificador / Nome do Ciclo</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => onPatch({ name: e.target.value })}
            placeholder="Ex: Aquecimento Marcelo"
            style={INPUT_STYLE}
          />
        </div>
        <div>
          <label style={FIELD_LABEL_STYLE}>Telefone de Destino</label>
          <input
            type="text"
            required
            value={form.targetPhone}
            onChange={(e) => onPatch({ targetPhone: e.target.value })}
            placeholder="Somente números com DDD"
            style={INPUT_STYLE}
          />
        </div>
      </div>

      <div
        style={{
          padding: '1rem',
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid rgba(255,255,255,0.05)',
          borderRadius: '12px',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '1rem',
        }}
      >
        <div>
          <h4
            style={{
              margin: '0 0 0.75rem 0',
              fontSize: '0.8rem',
              color: '#f59e0b',
              fontWeight: 700,
            }}
          >
            Progresso do Ciclo
          </h4>
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
          >
            <div>
              <label style={SUB_LABEL_STYLE}>
                Dia Atual do Ciclo (1 a {form.totalDays})
              </label>
              <input
                type="number"
                min={1}
                max={form.totalDays}
                value={form.currentDay}
                onChange={(e) =>
                  onPatch({ currentDay: Number(e.target.value) })
                }
                style={COMPACT_INPUT_STYLE}
              />
            </div>
            <div>
              <label style={SUB_LABEL_STYLE}>Duração Total (Dias)</label>
              <input
                type="number"
                min={1}
                value={form.totalDays}
                onChange={(e) => onPatch({ totalDays: Number(e.target.value) })}
                style={COMPACT_INPUT_STYLE}
              />
            </div>
          </div>
        </div>

        <div>
          <h4
            style={{
              margin: '0 0 0.75rem 0',
              fontSize: '0.8rem',
              color: '#10b981',
              fontWeight: 700,
            }}
          >
            Mensagens de Hoje
          </h4>
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
          >
            <div>
              <label style={SUB_LABEL_STYLE}>Mensagens Enviadas Hoje</label>
              <input
                type="number"
                min={0}
                value={form.msgsSentToday}
                onChange={(e) =>
                  onPatch({ msgsSentToday: Number(e.target.value) })
                }
                style={COMPACT_INPUT_STYLE}
              />
            </div>
            <div>
              <label style={SUB_LABEL_STYLE}>Meta de Mensagens Hoje</label>
              <input
                type="number"
                min={1}
                value={form.targetMsgsToday}
                onChange={(e) =>
                  onPatch({ targetMsgsToday: Number(e.target.value) })
                }
                style={COMPACT_INPUT_STYLE}
              />
            </div>
          </div>
        </div>
      </div>

      <div>
        <label style={{ ...FIELD_LABEL_STYLE, marginBottom: '0.5rem' }}>
          Janela de Atendimento (Expediente)
        </label>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.05)',
            padding: '0.75rem',
            borderRadius: '10px',
          }}
        >
          <Clock size={16} style={{ color: 'rgba(255, 255, 255, 0.4)' }} />
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <select
              value={form.startHour}
              onChange={(e) => onPatch({ startHour: Number(e.target.value) })}
              style={{
                ...COMPACT_INPUT_STYLE,
                width: undefined,
                flex: 1,
                padding: '0.45rem',
              }}
            >
              {Array.from({ length: 24 }).map((_, h) => (
                <option key={h} value={h} style={{ background: '#101114' }}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
            <span
              style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}
            >
              até
            </span>
            <select
              value={form.endHour}
              onChange={(e) => onPatch({ endHour: Number(e.target.value) })}
              style={{
                ...COMPACT_INPUT_STYLE,
                width: undefined,
                flex: 1,
                padding: '0.45rem',
              }}
            >
              {Array.from({ length: 24 }).map((_, h) => (
                <option key={h} value={h} style={{ background: '#101114' }}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}
      >
        <div>
          <label style={FIELD_LABEL_STYLE}>Volume Inicial (msgs/dia)</label>
          <input
            type="number"
            min={1}
            max={50}
            value={form.initialMsgsPerDay}
            onChange={(e) =>
              onPatch({ initialMsgsPerDay: Number(e.target.value) })
            }
            style={INPUT_STYLE}
          />
        </div>
        <div>
          <label style={FIELD_LABEL_STYLE}>Limite Máximo (msgs/dia)</label>
          <input
            type="number"
            min={10}
            value={form.maxMsgsPerDay}
            onChange={(e) => onPatch({ maxMsgsPerDay: Number(e.target.value) })}
            style={INPUT_STYLE}
          />
        </div>
      </div>

      <div>
        <label style={FIELD_LABEL_STYLE}>
          Prompt de Persona & Contexto Customizado da IA
        </label>
        <textarea
          value={form.customContext}
          onChange={(e) => onPatch({ customContext: e.target.value })}
          placeholder="Escreva a persona e instruções de conversação para o Google Gemini..."
          rows={3}
          style={{
            ...INPUT_STYLE,
            resize: 'vertical',
            fontSize: '0.82rem',
            fontFamily: 'inherit',
          }}
        />
      </div>
    </>
  );
}
