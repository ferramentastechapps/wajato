import type { Prisma } from '@prisma/client';

export interface HookTemplateFlags {
  enableHook?: boolean | null;
  hookMode?: string | null;
}

/**
 * Indica se o template usa envio em 2 etapas aguardando resposta do contato (ON_REPLY).
 */
export function isOnReplyHookTemplate(
  template?: HookTemplateFlags | null
): boolean {
  if (!template?.enableHook) return false;
  return (template.hookMode || 'ON_REPLY') === 'ON_REPLY';
}

/**
 * Monta o filtro de logs pendentes elegíveis para novo disparo na fila.
 * Em campanhas ON_REPLY, logs com hookStatus SENT/REPLIED aguardam ou já receberam
 * resposta e não podem voltar à fila para disparo direto do template principal.
 */
export function buildDispatchablePendingWhere(
  campaignId: string,
  template?: HookTemplateFlags | null
): Prisma.MessageLogWhereInput {
  if (!isOnReplyHookTemplate(template)) {
    return { campaignId, status: 'PENDING' };
  }
  return {
    campaignId,
    status: 'PENDING',
    OR: [{ hookStatus: null }, { hookStatus: { notIn: ['SENT', 'REPLIED'] } }],
  };
}
