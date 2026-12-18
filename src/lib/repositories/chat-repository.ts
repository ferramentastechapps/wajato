import { matchBrazilianPhoneLoose } from '@/lib/chat-phone';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';

export async function findConnectedInstanceNames(): Promise<string[]> {
  const rows = await prisma.whatsAppInstance.findMany({
    where: { status: 'CONNECTED' },
    select: { name: true },
  });
  return rows.map((r) => r.name);
}

export async function findContactCompanyIdByPhone(
  phone: string
): Promise<string | null> {
  const row = await prisma.contact.findUnique({
    where: { phone },
    select: { companyId: true },
  });
  return row?.companyId ?? null;
}

export async function assignDefaultPreferredInstanceIfMissing(
  phone: string,
  instanceName: string
): Promise<void> {
  if (!phone || !instanceName) return;
  try {
    await prisma.contact.updateMany({
      where: { phone, preferredInstanceName: null },
      data: { preferredInstanceName: instanceName },
    });
  } catch {}
}

export async function recordManualPanelTrialLog(params: {
  phone: string;
  appInput: string;
  messageOut: string;
}): Promise<void> {
  try {
    await prisma.chatbotLog.create({
      data: {
        phone: params.phone,
        messageIn: `[Painel] /teste ${params.appInput}`,
        messageOut: params.messageOut,
        source: 'MANUAL_PANEL',
      },
    });
  } catch {}
}

export async function findFirstConnectedInstanceName(): Promise<string | null> {
  const row = await prisma.whatsAppInstance.findFirst({
    where: { status: 'CONNECTED' },
    orderBy: { healthScore: 'desc' },
  });
  return row?.name ?? null;
}

export async function findInstanceByNameForStatus(instanceName: string) {
  return prisma.whatsAppInstance.findUnique({
    where: { name: instanceName },
  });
}

export async function findContactsByPhonesForChat(normalizedPhones: string[]) {
  return prisma.contact.findMany({
    where: { phone: { in: normalizedPhones } },
    select: {
      phone: true,
      name: true,
      tags: true,
      value: true,
      optOut: true,
      chatbotPausedUntil: true,
      preferredInstanceName: true,
      stage: { select: { id: true, name: true, color: true } },
    },
  });
}

export async function upsertMissingContactNamesForChat(
  contactsToUpsert: Array<{ phone: string; name: string }>
) {
  await Promise.all(
    contactsToUpsert.map((item) =>
      prisma.contact
        .upsert({
          where: { phone: item.phone },
          update: { name: item.name },
          create: { phone: item.phone, name: item.name },
        })
        .catch((err: unknown) =>
          logger.error(
            `[Chats Route] Erro ao cadastrar/atualizar contato ${item.phone}`,
            { message: err instanceof Error ? err.message : String(err) }
          )
        )
    )
  );
}

export async function listRecentStatusesByInstance(
  instanceName: string,
  since: Date
) {
  return prisma.whatsAppStatus.findMany({
    where: {
      instanceName,
      createdAt: { gte: since },
    },
    orderBy: { createdAt: 'asc' },
  });
}

export async function findContactNamesByPhones(normalizedPhones: string[]) {
  return prisma.contact.findMany({
    where: { phone: { in: normalizedPhones } },
    select: { phone: true, name: true },
  });
}

export async function createWhatsAppStatusRecord(data: {
  instanceName: string;
  senderJid: string;
  senderName: string;
  mediaType: string;
  content: string;
  mediaUrl: string | null;
}) {
  return prisma.whatsAppStatus.create({ data });
}

export interface ChatReplySignals {
  repliedPhones: string[];
  repliedRemoteJids: string[];
  ownInstancePhones: string[];
}

export async function findPhonesWithReplies(
  normalizedPhones: string[]
): Promise<string[]> {
  if (normalizedPhones.length === 0) return [];
  const contacts = await prisma.contact.findMany({
    where: {
      phone: { in: normalizedPhones },
      logs: {
        some: {
          OR: [{ repliedAt: { not: null } }, { hookRepliedAt: { not: null } }],
        },
      },
    },
    select: { phone: true },
  });
  return contacts.map((c) => c.phone);
}

export async function findChatReplySignals(
  expandedPhones: string[],
  remoteJids: string[]
): Promise<ChatReplySignals> {
  const nonGroupJids = Array.from(
    new Set(
      remoteJids.filter(
        (j) => j && !j.endsWith('@g.us') && j !== 'status@broadcast'
      )
    )
  );

  const [repliedContactPhones, inboundMessages, instances] = await Promise.all([
    findPhonesWithReplies(expandedPhones),
    expandedPhones.length > 0 || nonGroupJids.length > 0
      ? prisma.chatMessage.findMany({
          where: {
            fromMe: false,
            NOT: [
              { remoteJid: { endsWith: '@g.us' } },
              { remoteJid: 'status@broadcast' },
            ],
            OR: [
              ...(expandedPhones.length > 0
                ? [{ phone: { in: expandedPhones } }]
                : []),
              ...(nonGroupJids.length > 0
                ? [{ remoteJid: { in: nonGroupJids } }]
                : []),
            ],
          },
          distinct: ['remoteJid', 'phone'],
          select: { remoteJid: true, phone: true },
        })
      : Promise.resolve([]),
    prisma.whatsAppInstance.findMany({
      where: { phone: { not: null } },
      select: { phone: true },
    }),
  ]);

  const ownInstancePhones = instances
    .map((i) => i.phone)
    .filter((p): p is string => Boolean(p));

  const repliedPhones = new Set<string>(repliedContactPhones);
  const repliedRemoteJids = new Set<string>();

  for (const msg of inboundMessages) {
    const isOwnChip =
      Boolean(msg.phone) &&
      ownInstancePhones.some((own) =>
        matchBrazilianPhoneLoose(own, msg.phone as string)
      );
    if (isOwnChip) continue;
    if (msg.phone) repliedPhones.add(msg.phone);
    if (msg.remoteJid) repliedRemoteJids.add(msg.remoteJid);
  }

  return {
    repliedPhones: Array.from(repliedPhones),
    repliedRemoteJids: Array.from(repliedRemoteJids),
    ownInstancePhones,
  };
}

export async function findChatMessageMedia(
  instanceName: string,
  messageId: string
): Promise<{ mediaUrl: string | null; mimeType: string | null } | null> {
  return prisma.chatMessage.findFirst({
    where: { instanceName, messageId, mediaUrl: { not: null } },
    select: { mediaUrl: true, mimeType: true },
  });
}
