import React from 'react';
import { X, AlertCircle } from 'lucide-react';

export type SegmentEngagementLevel = 'ALL' | 'READ' | 'DELIVERED' | 'UNENGAGED';
export type SegmentFunnelPreset =
  | 'ALL'
  | 'TRIAL_EXPIRED'
  | 'TRIAL_ACTIVE'
  | 'REPLIED_NO_TRIAL'
  | 'SENT_NO_REPLY'
  | 'RECOVERY';

export interface SegmentGroupOption {
  id: string;
  name: string;
}

interface CreateSegmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  groups: SegmentGroupOption[];
  name: string;
  onNameChange: (val: string) => void;
  description: string;
  onDescriptionChange: (val: string) => void;
  groupId: string;
  onGroupIdChange: (val: string) => void;
  tagsInput: string;
  onTagsInputChange: (val: string) => void;
  excludedTagsInput: string;
  onExcludedTagsInputChange: (val: string) => void;
  engagement: SegmentEngagementLevel;
  onEngagementChange: (val: SegmentEngagementLevel) => void;
  funnelPreset: SegmentFunnelPreset;
  onFunnelPresetChange: (val: SegmentFunnelPreset) => void;
  excludeActiveSubscribers: boolean;
  onExcludeActiveSubscribersChange: (val: boolean) => void;
  errorMsg: string;
  isSubmitting: boolean;
}

export function CreateSegmentModal({
  isOpen,
  onClose,
  onSubmit,
  groups,
  name,
  onNameChange,
  description,
  onDescriptionChange,
  groupId,
  onGroupIdChange,
  tagsInput,
  onTagsInputChange,
  excludedTagsInput,
  onExcludedTagsInputChange,
  engagement,
  onEngagementChange,
  funnelPreset,
  onFunnelPresetChange,
  excludeActiveSubscribers,
  onExcludeActiveSubscribersChange,
  errorMsg,
  isSubmitting,
}: CreateSegmentModalProps) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h3 className="modal-title">Nova Segmentação Dinâmica</h3>
          <X className="modal-close" onClick={onClose} />
        </div>
        <form onSubmit={onSubmit}>
          <div className="modal-body">
            {errorMsg && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  color: '#ef4444',
                  padding: '0.75rem',
                  borderRadius: '8px',
                  marginBottom: '1rem',
                  fontSize: '0.8125rem',
                }}
              >
                <AlertCircle size={16} />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Nome da Segmentação</label>
              <input
                type="text"
                className="input-control"
                placeholder="Ex: Leads VIPs Recentes"
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Descrição</label>
              <input
                type="text"
                className="input-control"
                placeholder="Ex: Clientes premium que leram mensagens recentemente"
                value={description}
                onChange={(e) => onDescriptionChange(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Grupo de Contatos Base (Opcional)
              </label>
              <select
                className="input-control"
                value={groupId}
                onChange={(e) => onGroupIdChange(e.target.value)}
              >
                <option value="">Qualquer Grupo</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                Tags Inclusas (separadas por vírgula)
              </label>
              <input
                type="text"
                className="input-control"
                placeholder="Ex: vip, comprou_recentemente"
                value={tagsInput}
                onChange={(e) => onTagsInputChange(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Blacklist / Tags Excluídas (separadas por vírgula)
              </label>
              <input
                type="text"
                className="input-control"
                placeholder="Ex: blacklist, nao_perturbe"
                value={excludedTagsInput}
                onChange={(e) => onExcludedTagsInputChange(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Nível de Engajamento</label>
              <select
                className="input-control"
                value={engagement}
                onChange={(e) =>
                  onEngagementChange(e.target.value as SegmentEngagementLevel)
                }
              >
                <option value="ALL">Qualquer Histórico</option>
                <option value="READ">
                  Apenas contatos que já Leram mensagens
                </option>
                <option value="DELIVERED">
                  Apenas contatos que Receberam/Leram mensagens
                </option>
                <option value="UNENGAGED">
                  Apenas contatos Não Engajados (sem leituras/entregas)
                </option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                Etapa / Remarketing do Funil
              </label>
              <select
                className="input-control"
                value={funnelPreset}
                onChange={(e) =>
                  onFunnelPresetChange(e.target.value as SegmentFunnelPreset)
                }
              >
                <option value="ALL">Qualquer fase do funil</option>
                <option value="TRIAL_EXPIRED">
                  Testes vencidos (Recuperação / Remarketing)
                </option>
                <option value="TRIAL_ACTIVE">
                  Testes ativos no momento (Fechamento)
                </option>
                <option value="REPLIED_NO_TRIAL">
                  Responderam mas não geraram teste
                </option>
                <option value="SENT_NO_REPLY">
                  Receberam disparo e não responderam
                </option>
              </select>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.82rem',
                color: '#d1d5db',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={excludeActiveSubscribers}
                onChange={(e) =>
                  onExcludeActiveSubscribersChange(e.target.checked)
                }
              />
              Excluir quem já assinou (plano ativo) e opt-outs
            </label>
          </div>
          <div className="modal-footer">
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
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Salvando...' : 'Criar Segmento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
