import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export const SEND_FAILURE_TAG = 'falha-envio';
export const NO_WHATSAPP_TAG = 'sem-whatsapp';

const NON_FAILURE_ERROR_EXACT = [
  'Campanha cancelada pelo usuário',
  'Mensagem já enviada anteriormente nesta campanha',
];

/**
 * Filtro Prisma que identifica logs `FAILED` decorrentes de falha real de envio
 * (exclui cancelamento manual e prevenção de duplicata).
 */
export function buildRealSendFailureWhere(
  extraWhere: Prisma.MessageLogWhereInput = {}
): Prisma.MessageLogWhereInput {
  return {
    ...extraWhere,
    status: 'FAILED',
    OR: [
      { error: null },
      {
        AND: [
          { error: { notIn: NON_FAILURE_ERROR_EXACT } },
          { error: { not: { startsWith: 'Duplicata prevenida:' } } },
        ],
      },
    ],
  };
}

/**
 * Retorna os IDs de contatos bloqueados para novos disparos:
 * opt-out, tag `sem-whatsapp`/`falha-envio` ou falha real em envio anterior.
 */
export async function findBlockedContactIds(
  contactIds: string[],
  excludeCampaignId?: string
): Promise<Set<string>> {
  if (contactIds.length === 0) return new Set();

  const [flaggedContacts, priorFailedLogs] = await Promise.all([
    prisma.contact.findMany({
      where: {
        id: { in: contactIds },
        OR: [
          { optOut: true },
          { tags: { hasSome: [SEND_FAILURE_TAG, NO_WHATSAPP_TAG] } },
        ],
      },
      select: { id: true },
    }),
    prisma.messageLog.findMany({
      where: buildRealSendFailureWhere({
        contactId: { in: contactIds },
        ...(excludeCampaignId
          ? { campaignId: { not: excludeCampaignId } }
          : {}),
      }),
      select: { contactId: true },
      distinct: ['contactId'],
    }),
  ]);

  return new Set([
    ...flaggedContacts.map((c) => c.id),
    ...priorFailedLogs.map((l) => l.contactId),
  ]);
}

/**
 * Adiciona a tag permanente de falha de envio no contato para impedir novas tentativas.
 */
export async function markContactSendFailureTag(
  contactId: string
): Promise<void> {
  const contact = await prisma.contact.findUnique({
    where: { id: contactId },
    select: { tags: true },
  });
  if (!contact) return;

  const currentTags = contact.tags || [];
  if (currentTags.includes(SEND_FAILURE_TAG)) return;

  await prisma.contact.update({
    where: { id: contactId },
    data: { tags: [...currentTags, SEND_FAILURE_TAG] },
  });
}
