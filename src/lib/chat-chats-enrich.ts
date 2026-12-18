import type { NormalizedChatItem } from '@/lib/chat-chats-helper';
import {
  findContactsByPhonesForChat,
  findPhonesWithReplies,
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
  const existingTs = existing.conversationTimestamp || 0;
  const currentTs = incoming.conversationTimestamp || 0;
  if (currentTs > existingTs) {
    existing.conversationTimestamp = currentTs;
    existing.lastMessage = incoming.lastMessage;
  }
}

export function deduplicateNormalizedChats(
  items: NormalizedChatItem[]
): NormalizedChatItem[] {
  const map = new Map<string, NormalizedChatItem>();
  for (const chat of items) {
    const key = chat.phoneNumber || chat.id;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...chat });
    } else {
      mergeChatEntry(existing, chat);
    }
  }
  return Array.from(map.values());
}

function findContactInMap(
  contactMap: Map<string, Partial<ChatContactRecord>>,
  phoneNumber: string
) {
  const altPhone = phoneNumber.startsWith('55')
    ? phoneNumber.slice(2)
    : `55${phoneNumber}`;
  return contactMap.get(phoneNumber) || contactMap.get(altPhone);
}

export async function enrichAndSortChats(
  uniqueMappedChats: NormalizedChatItem[],
  requestedInstanceName: string
) {
  const phoneNumbers = uniqueMappedChats
    .map((c) => c.phoneNumber)
    .filter((p): p is string => Boolean(p));

  const normalizedPhones = [
    ...phoneNumbers,
    ...phoneNumbers.map((p) => (p.startsWith('55') ? p.slice(2) : `55${p}`)),
  ];

  const dbContacts = await findContactsByPhonesForChat(normalizedPhones);
  const contactMap = new Map<string, Partial<ChatContactRecord>>();
  for (const c of dbContacts) {
    contactMap.set(c.phone, c);
  }

  // Busca contatos que responderam (MessageLog.repliedAt != null)
  const repliedPhones = await findPhonesWithReplies(normalizedPhones);
  const repliedSet = new Set(repliedPhones);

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

    const hasReplied = c.phoneNumber ? repliedSet.has(c.phoneNumber) : false;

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

  return finalChats.sort(
    (a, b) => (b.conversationTimestamp || 0) - (a.conversationTimestamp || 0)
  );
}
