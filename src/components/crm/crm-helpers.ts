import { logger } from '@/lib/logger';
import type { Contact, Stage } from './crm-types';

export function toLogError(err: unknown): Error | Record<string, string> {
  return err instanceof Error ? err : { error: String(err) };
}

export function moveContactBetweenStages({
  stages,
  unassigned,
  contactId,
  targetStageId,
}: {
  stages: Stage[];
  unassigned: Contact[];
  contactId: string;
  targetStageId: string | null;
}): { updatedStages: Stage[]; updatedUnassigned: Contact[] } | null {
  let movedContact: Contact | undefined;
  const updatedStages = stages.map((stage) => {
    const found = stage.contacts.find((c) => c.id === contactId);
    if (!found) return stage;
    movedContact = found;
    return {
      ...stage,
      contacts: stage.contacts.filter((c) => c.id !== contactId),
    };
  });

  let updatedUnassigned = unassigned;
  if (!movedContact) {
    movedContact = unassigned.find((c) => c.id === contactId);
    if (movedContact) {
      updatedUnassigned = unassigned.filter((c) => c.id !== contactId);
    }
  }
  if (!movedContact) return null;

  const contact = movedContact;
  if (targetStageId === null) {
    return {
      updatedStages,
      updatedUnassigned: [contact, ...updatedUnassigned],
    };
  }

  return {
    updatedStages: updatedStages.map((stage) =>
      stage.id === targetStageId
        ? { ...stage, contacts: [contact, ...stage.contacts] }
        : stage
    ),
    updatedUnassigned,
  };
}

export async function postCrmContactAction({
  body,
  fallbackError,
  connectionError,
  onSuccess,
}: {
  body: Record<string, unknown>;
  fallbackError: string;
  connectionError: string;
  onSuccess: () => void;
}): Promise<boolean> {
  try {
    const response = await fetch('/api/crm/stages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      onSuccess();
      return true;
    }
    const data = await response.json();
    alert(data.message || fallbackError);
    return false;
  } catch (err) {
    logger.error(connectionError, toLogError(err));
    alert(connectionError);
    return false;
  }
}

export async function persistStageMove({
  contactId,
  targetStageId,
  onSettled,
}: {
  contactId: string;
  targetStageId: string | null;
  onSettled: () => void;
}): Promise<void> {
  try {
    await fetch('/api/crm/stages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'MOVE',
        contactId,
        stageId: targetStageId,
      }),
    });
  } catch (err) {
    logger.error('Erro ao salvar movimentação:', toLogError(err));
  } finally {
    onSettled();
  }
}

export async function createCrmStage({
  name,
  color,
  order,
  onSuccess,
}: {
  name: string;
  color: string;
  order: number;
  onSuccess: () => void;
}): Promise<boolean> {
  try {
    const response = await fetch('/api/crm/stages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, color, order }),
    });
    if (response.ok) {
      onSuccess();
      return true;
    }
  } catch (err) {
    logger.error('Erro ao adicionar estágio:', toLogError(err));
  }
  return false;
}

export async function syncCrmPipelineRequest({
  mode = 'advance',
  forceUpgrade = false,
}: {
  mode?: 'unassigned' | 'advance' | 'full';
  forceUpgrade?: boolean;
}): Promise<{
  ok: boolean;
  stats?: { checked: number; updated: number };
  message?: string;
}> {
  try {
    const response = await fetch('/api/crm/stages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: forceUpgrade ? 'APPLY_STANDARD_FUNNEL' : 'SYNC_PIPELINE',
        mode,
        forceUpgrade,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      return {
        ok: false,
        message: data.message || 'Erro ao sincronizar funil.',
      };
    }
    return { ok: true, stats: data.stats };
  } catch (err) {
    logger.error('Erro ao sincronizar funil:', toLogError(err));
    return { ok: false, message: 'Erro de conexão ao sincronizar funil.' };
  }
}

export async function deleteCrmStage(
  id: string,
  onSuccess: () => void
): Promise<void> {
  if (
    !confirm(
      'Excluir este estágio? Os contatos contidos nele voltarão para "Inbox / Sem Estágio".'
    )
  ) {
    return;
  }
  try {
    const response = await fetch(`/api/crm/stages?id=${id}`, {
      method: 'DELETE',
    });
    if (response.ok) onSuccess();
  } catch (err) {
    logger.error('Erro ao excluir estágio:', toLogError(err));
  }
}
