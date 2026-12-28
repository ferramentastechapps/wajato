import type { NormalizedChatItem } from '@/lib/chat-chats-helper';
import {
  expandBrazilianPhoneVariants,
  matchBrazilianPhoneLoose,
} from '@/lib/chat-phone';
import { lidResolver } from '@/lib/lid-resolver';
import {
  findChatReplySignals,
  findContactsByPhonesForChat,
  upsertMissingContactNamesForChat,
} from '@/lib/repositories/chat-repository';

type ChatContactRecord = Awaited<
  ReturnType<typeof findContactsByPhonesForChat>
>[number];

function mergeChatEntry(
  existing: NormalizedChatItem,
  incoming: NormalizedChatItem
): void {
  existing.unreadCount =
    (existing.unreadCount || 0) + (incoming.unreadCount || 0);
  if (existing.id.endsWith('@lid') && !incoming.id.endsWith('@lid')) {
    existing.id = incoming.id;
  }
  if (!existing.instanceName && incoming.instanceName) {
    existing.instanceName = incoming.instanceName;
  }
  const existingTs = Number.isFinite(existing.conversationTimestamp)
    ? (existing.conversationTimestamp as number)
    : 0;
  const currentTs = Number.isFinite(incoming.conversationTimestamp)
    ? (incoming.conversationTimestamp as number)
    : 0;
  if (currentTs > existingTs) {
    existing.conversationTimestamp = currentTs;
    existing.lastMessage = incoming.lastMessage;
    if (incoming.instanceName) existing.instanceName = incoming.instanceName;
    if (incoming.name && !incoming.name.startsWith('+'))
      existing.name = incoming.name;
  }
  if (incoming.hasInboundMessage) {
    existing.hasInboundMessage = true;
  }
}

export function deduplicateNormalizedChats(
  items: NormalizedChatItem[]
): NormalizedChatItem[] {
  const map = new Map<string, NormalizedChatItem>();
  for (const chat of items) {
    // Multichip: o mesmo cliente em dois chips são duas conversas.
    // Mesclar só Evolution+local do MESMO chip, nunca entre chips.
    const key = `${chat.instanceName || ''}|${chat.phoneNumber || chat.id}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...chat });
    } else {
      mergeChatEntry(existing, chat);
    }
  }
  return Array.from(map.values());
}

function isGroupOrStatusJid(jid: string): boolean {
  return jid.endsWith('@g.us') || jid === 'status@broadcast';
}

function resolveChatHasReplied(
  c: NormalizedChatItem,
  repliedPhoneSet: Set<string>,
  repliedJidSet: Set<string>,
  ownInstancePhones: string[]
): boolean {
  if (isGroupOrStatusJid(c.remoteJid)) return false;
  if (repliedJidSet.has(c.remoteJid) || repliedJidSet.has(c.id)) return true;

  if (c.phoneNumber) {
    if (
      expandBrazilianPhoneVariants(c.phoneNumber).some((v) =>
        repliedPhoneSet.has(v)
      )
    ) {
      return true;
    }
    const resolvedLid = lidResolver.getLid(c.phoneNumber);
    if (resolvedLid && repliedJidSet.has(resolvedLid)) return true;
  }

  if (!c.hasInboundMessage) return false;
  const phone = c.phoneNumber;
  return (
    !phone ||
    !ownInstancePhones.some((own) => matchBrazilianPhoneLoose(own, phone))
  );
}

function findContactInMap(
  contactMap: Map<string, Partial<ChatContactRecord>>,
  phoneNumber: string
) {
  for (const variant of expandBrazilianPhoneVariants(phoneNumber)) {
    const found = contactMap.get(variant);
    if (found) return found;
  }
  return undefined;
}

export async function enrichAndSortChats(
  uniqueMappedChats: NormalizedChatItem[],
  requestedInstanceName: string
) {
  const phoneNumbers = uniqueMappedChats
    .map((c) => c.phoneNumber)
    .filter((p): p is string => Boolean(p));

  const normalizedPhones = Array.from(
    new Set(phoneNumbers.flatMap((p) => expandBrazilianPhoneVariants(p)))
  );

  const candidateRemoteJids = Array.from(
    new Set(
      uniqueMappedChats.flatMap((c) => {
        if (isGroupOrStatusJid(c.remoteJid)) return [];
        const lid = c.phoneNumber ? lidResolver.getLid(c.phoneNumber) : null;
        return [c.remoteJid, c.id, ...(lid ? [lid] : [])];
      })
    )
  );

  const [dbContacts, replySignals] = await Promise.all([
    findContactsByPhonesForChat(normalizedPhones),
    findChatReplySignals(normalizedPhones, candidateRemoteJids),
  ]);

  const contactMap = new Map<string, Partial<ChatContactRecord>>();
  for (const c of dbContacts) {
    contactMap.set(c.phone, c);
  }

  const repliedPhoneSet = new Set(
    replySignals.repliedPhones.flatMap((p) => expandBrazilianPhoneVariants(p))
  );
  const repliedJidSet = new Set(replySignals.repliedRemoteJids);

  const contactsToUpsert = uniqueMappedChats
    .filter(
      (c) =>
        Boolean(c.phoneNumber) &&
        Boolean(c.pushName) &&
        !c.pushName?.includes('@') &&
        !c.remoteJid.endsWith('@g.us')
    )
    .map((c) => ({
      phone: c.phoneNumber as string,
      name: c.pushName as string,
    }))
    .filter((item) => !findContactInMap(contactMap, item.phone)?.name);

  if (contactsToUpsert.length > 0) {
    await upsertMissingContactNamesForChat(contactsToUpsert);
    for (const item of contactsToUpsert) {
      const prev = contactMap.get(item.phone) || {};
      contactMap.set(item.phone, {
        ...prev,
        phone: item.phone,
        name: item.name,
      });
    }
  }

  const finalChats = uniqueMappedChats.map((c) => {
    const dbInfo = c.phoneNumber
      ? findContactInMap(contactMap, c.phoneNumber)
      : undefined;
    const finalName = dbInfo?.name || c.name;
    const crm = dbInfo
      ? {
          stage: dbInfo.stage || null,
          tags: dbInfo.tags || [],
          value: dbInfo.value || 0,
          optOut: dbInfo.optOut || false,
          chatbotPausedUntil: dbInfo.chatbotPausedUntil || null,
          preferredInstanceName: dbInfo.preferredInstanceName || null,
        }
      : null;

    const hasReplied = resolveChatHasReplied(
      c,
      repliedPhoneSet,
      repliedJidSet,
      replySignals.ownInstancePhones
    );

    return {
      id: c.id,
      name: finalName,
      unreadCount: c.unreadCount,
      conversationTimestamp: c.conversationTimestamp,
      lastMessage: c.lastMessage,
      phoneNumber: c.phoneNumber,
      profilePicUrl: c.profilePicUrl,
      instanceName:
        c.instanceName ||
        (requestedInstanceName !== 'all' ? requestedInstanceName : undefined),
      crm,
      hasReplied,
    };
  });

  const ts = (v?: number) => (Number.isFinite(v) ? (v as number) : 0);
  return finalChats.sort(
    (a, b) => ts(b.conversationTimestamp) - ts(a.conversationTimestamp)
  );
}
