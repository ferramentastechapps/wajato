import type {
  CampaignCompanyOption,
  CampaignGroupOption,
  CampaignInstanceOption,
  CampaignSegmentOption,
  CampaignTemplateOption,
  type WeekendHours,
} from './campaigns-types';

export interface CreateCampaignInput {
  name: string;
  targetType: 'GROUP' | 'SEGMENT';
  groupId: string;
  segmentId: string;
  companyId: string;
  templateId: string;
  delayMin: number;
  delayMax: number;
  batchSize: number;
  batchCooldown: number;
  startHour: number;
  endHour: number;
  allowedDays: number[];
  weekendHours: WeekendHours;
  instanceMode: 'AUTO_MATURE' | 'SPECIFIC';
  selectedInstances: string[];
  isScheduled: boolean;
  scheduledAt: string;
  followUpEnabled: boolean;
  followUpTemplateId: string;
  followUpDelayHours: number;
}

export function validateCreateCampaignInput(
  input: CreateCampaignInput
): string | null {
  const targetId =
    input.targetType === 'GROUP' ? input.groupId : input.segmentId;
  if (!input.name || !targetId || !input.templateId) {
    return 'Todos os campos marcados são obrigatórios';
  }
  if (input.isScheduled && !input.scheduledAt) {
    return 'Selecione data e hora.';
  }
  if (input.delayMin < 120) {
    return 'Delay mínimo: 120 segundos (2 minutos).';
  }
  if (input.delayMax <= input.delayMin) {
    return 'Delay máximo deve ser maior que o mínimo.';
  }
  if (
    input.startHour >= input.endHour &&
    !(input.startHour === 0 && input.endHour === 23)
  ) {
    return 'Horário de início deve ser menor que o horário de término.';
  }
  const w = input.weekendHours;
  if (
    w.saturdayStartHour != null &&
    w.saturdayEndHour != null &&
    w.saturdayStartHour >= w.saturdayEndHour
  ) {
    return 'Horário de sábado: início deve ser menor que o término.';
  }
  if (
    w.sundayStartHour != null &&
    w.sundayEndHour != null &&
    w.sundayStartHour >= w.sundayEndHour
  ) {
    return 'Horário de domingo: início deve ser menor que o término.';
  }
  if (input.allowedDays.length === 0) {
    return 'Selecione ao menos um dia da semana permitido.';
  }
  if (
    input.instanceMode === 'SPECIFIC' &&
    input.selectedInstances.length === 0
  ) {
    return 'Selecione ao menos um chip/instância para a campanha.';
  }
  return null;
}

export async function createCampaignRequest(
  input: CreateCampaignInput
): Promise<void> {
  const targetId =
    input.targetType === 'GROUP' ? input.groupId : input.segmentId;
  const res = await fetch('/api/campaigns', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: input.name,
      companyId: input.companyId || undefined,
      groupId: input.targetType === 'GROUP' ? targetId : undefined,
      segmentId: input.targetType === 'SEGMENT' ? targetId : undefined,
      templateId: input.templateId,
      delayMin: input.delayMin,
      delayMax: input.delayMax,
      batchSize: input.batchSize > 0 ? input.batchSize : undefined,
      batchCooldown: input.batchSize > 0 ? input.batchCooldown : undefined,
      startHour: input.startHour,
      endHour: input.endHour,
      allowedDays: input.allowedDays,
      saturdayStartHour: input.weekendHours.saturdayStartHour,
      saturdayEndHour: input.weekendHours.saturdayEndHour,
      sundayStartHour: input.weekendHours.sundayStartHour,
      sundayEndHour: input.weekendHours.sundayEndHour,
      instanceMode: input.instanceMode,
      instanceNames:
        input.instanceMode === 'SPECIFIC' ? input.selectedInstances : [],
      scheduledAt:
        input.isScheduled && input.scheduledAt
          ? new Date(input.scheduledAt).toISOString()
          : undefined,
      followUpEnabled: input.followUpEnabled,
      followUpTemplateId: input.followUpEnabled
        ? input.followUpTemplateId
        : undefined,
      followUpDelayHours: input.followUpEnabled
        ? input.followUpDelayHours
        : undefined,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Erro ao criar campanha');
}

export async function postCampaignActionRequest(
  id: string,
  action: 'START' | 'PAUSE' | 'CANCEL'
): Promise<void> {
  const r = await fetch(`/api/campaigns/${id}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  });
  if (!r.ok) alert((await r.json()).message || 'Erro.');
}

export async function deleteCampaignRequest(id: string): Promise<void> {
  await fetch(`/api/campaigns/${id}`, { method: 'DELETE' });
}

export async function fetchCampaignFormOptions(): Promise<{
  groups: CampaignGroupOption[] | null;
  templates: CampaignTemplateOption[] | null;
  segments: CampaignSegmentOption[] | null;
  companies: CampaignCompanyOption[] | null;
  instances: CampaignInstanceOption[] | null;
}> {
  const [cr, tr, sr, cor, ir] = await Promise.all([
    fetch('/api/contacts'),
    fetch('/api/templates'),
    fetch('/api/contacts/segments'),
    fetch('/api/companies'),
    fetch('/api/whatsapp/instances'),
  ]);
  const groups = cr.ok ? (await cr.json()).groups || [] : null;
  const templates = tr.ok ? (await tr.json()).templates || [] : null;
  const segments = sr.ok ? (await sr.json()).segments || [] : null;
  const companies = cor.ok ? (await cor.json()).companies || [] : null;
  let instances: CampaignInstanceOption[] | null = null;
  if (ir.ok) {
    const instData = await ir.json();
    instances = Array.isArray(instData) ? instData : instData.instances || [];
  }
  return { groups, templates, segments, companies, instances };
}
