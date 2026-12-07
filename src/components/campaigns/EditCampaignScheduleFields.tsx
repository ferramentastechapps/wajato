import React from 'react';

interface EditCampaignScheduleFieldsProps {
  delayMin: number;
  onDelayMinChange: (v: number) => void;
  delayMax: number;
  onDelayMaxChange: (v: number) => void;
  startHour: number;
  onStartHourChange: (v: number) => void;
  endHour: number;
  onEndHourChange: (v: number) => void;
  allowedDays: number[];
  onAllowedDaysChange: (days: number[]) => void;
  batchSize: number;
  onBatchSizeChange: (v: number) => void;
  batchCooldown: number;
  onBatchCooldownChange: (v: number) => void;
  instanceMode: string;
  onInstanceModeChange: (v: string) => void;
  selectedInstances: string[];
  onSelectedInstancesChange: (names: string[]) => void;
  instances: any[];
  companyId: string;
  onCompanyIdChange: (v: string) => void;
  companies: any[];
}

export function EditCampaignScheduleFields({
  delayMin,
  onDelayMinChange,
  delayMax,
  onDelayMaxChange,
  startHour,
  onStartHourChange,
  endHour,
  onEndHourChange,
  allowedDays,
  onAllowedDaysChange,
  batchSize,
  onBatchSizeChange,
  batchCooldown,
  onBatchCooldownChange,
  instanceMode,
  onInstanceModeChange,
  selectedInstances,
  onSelectedInstancesChange,
  instances,
  companyId,
  onCompanyIdChange,
  companies,
}: EditCampaignScheduleFieldsProps) {
  return (
    <>
      {/* Delays */}
      <div>
        <label className="form-label">
          Intervalo entre mensagens (segundos)
        </label>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '1rem',
          }}
        >
          <div>
            <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
              Mínimo
            </label>
            <input
              type="number"
              className="form-input"
              value={delayMin}
              onChange={(e) => onDelayMinChange(Number(e.target.value))}
              min={5}
            />
          </div>
          <div>
            <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
              Máximo
            </label>
            <input
              type="number"
              className="form-input"
              value={delayMax}
              onChange={(e) => onDelayMaxChange(Number(e.target.value))}
              min={5}
            />
          </div>
        </div>
      </div>

      {/* Horários */}
      <div>
        <label className="form-label">Horário de envio</label>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '1rem',
          }}
        >
          <div>
            <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
              Início
            </label>
            <input
              type="number"
              className="form-input"
              value={startHour}
              onChange={(e) => onStartHourChange(Number(e.target.value))}
              min={0}
              max={23}
            />
          </div>
          <div>
            <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Fim</label>
            <input
              type="number"
              className="form-input"
              value={endHour}
              onChange={(e) => onEndHourChange(Number(e.target.value))}
              min={0}
              max={23}
            />
          </div>
        </div>
      </div>

      {/* Dias da semana */}
      <div>
        <label className="form-label">Dias permitidos</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((day, idx) => {
            const isChecked =
              Array.isArray(allowedDays) && allowedDays.includes(idx);
            return (
              <label
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.5rem',
                  background: isChecked
                    ? 'rgba(16,185,129,0.1)'
                    : 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => {
                    if (!Array.isArray(allowedDays)) {
                      onAllowedDaysChange([idx]);
                      return;
                    }
                    if (allowedDays.includes(idx)) {
                      onAllowedDaysChange(allowedDays.filter((d) => d !== idx));
                    } else {
                      onAllowedDaysChange([...allowedDays, idx].sort());
                    }
                  }}
                />
                {day}
              </label>
            );
          })}
        </div>
      </div>

      {/* Lotes */}
      <div>
        <label className="form-label">Envio em lotes (opcional)</label>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '1rem',
          }}
        >
          <div>
            <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
              Tamanho do lote (0 = desabilitado)
            </label>
            <input
              type="number"
              className="form-input"
              value={batchSize}
              onChange={(e) => onBatchSizeChange(Number(e.target.value))}
              min={0}
            />
          </div>
          <div>
            <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
              Pausa entre lotes (segundos)
            </label>
            <input
              type="number"
              className="form-input"
              value={batchCooldown}
              onChange={(e) => onBatchCooldownChange(Number(e.target.value))}
              min={60}
            />
          </div>
        </div>
      </div>

      {/* Modo de instância */}
      <div>
        <label className="form-label">Chips utilizados</label>
        <select
          className="form-control"
          value={instanceMode}
          onChange={(e) => onInstanceModeChange(e.target.value)}
        >
          <option value="AUTO_MATURE">Automático (apenas chips maduros)</option>
          <option value="AUTO_ALL">Automático (todos disponíveis)</option>
          <option value="SPECIFIC">Específicos</option>
        </select>
        {instanceMode === 'SPECIFIC' && (
          <div
            style={{
              marginTop: '0.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            {instances
              .filter((i) => i.status === 'CONNECTED')
              .map((inst) => (
                <label
                  key={inst.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedInstances.includes(inst.name)}
                    onChange={() => {
                      if (selectedInstances.includes(inst.name)) {
                        onSelectedInstancesChange(
                          selectedInstances.filter((n) => n !== inst.name)
                        );
                      } else {
                        onSelectedInstancesChange([
                          ...selectedInstances,
                          inst.name,
                        ]);
                      }
                    }}
                  />
                  {inst.name}
                </label>
              ))}
          </div>
        )}
      </div>

      {/* Empresa */}
      {companies.length > 0 && (
        <div>
          <label className="form-label">Empresa / Agente IA (opcional)</label>
          <select
            className="form-control"
            value={companyId}
            onChange={(e) => onCompanyIdChange(e.target.value)}
          >
            <option value="">Padrão do sistema</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}
