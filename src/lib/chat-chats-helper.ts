import { formatReactionBody } from '@/lib/chatbot/reactions';
import { getLocalChatSummaries } from '@/lib/chat-store';
import { evolutionApi } from '@/lib/evolution';
import type { EvolutionChatSummary } from '@/lib/evolution/types';
import { lidResolver } from '@/lib/lid-resolver';
import { logger } from '@/lib/logger';
import { findConnectedInstanceNames } from '@/lib/repositories/chat-repository';

export interface LastMessageShape {
  key?: { fromMe?: boolean; remoteJidAlt?: string; participantAlt?: string };
  message?: {
    conversation?: string;
    extendedTextMessage?: { text?: string };
    imageMessage?: { caption?: string };
    reactionMessage?: { text?: string };
  };
  text?: string;
  messageTimestamp?: number | string | { low?: number; high?: number };
}

export type ChatWithInstance = EvolutionChatSummary & {
  instanceName?: string;
  updatedAt?: string;
  profilePicUrl?: string | null;
};

export interface NormalizedChatItem {
  id: string;
  name: string;
  unreadCount: number;
  conversationTimestamp: number | undefined;
  lastMessage: string;
  phoneNumber: string | undefined;
  pushName: string | null;
  profilePicUrl: string | null;
  remoteJid: string;
  instanceName: string | undefined;
  hasInboundMessage?: boolean;
}

export async function fetchScopedChats(instanceName: string): Promise<{
  chats: ChatWithInstance[];
  scopeNames: string[];
}> {
  if (instanceName !== 'all') {
    const list = await evolutionApi.findChats(instanceName);
    return {
      chats: list.map((c) => ({ ...c, instanceName })),
      scopeNames: [instanceName],
    };
  }

  const names = await findConnectedInstanceNames();
  if (names.length === 0) {
    return { chats: [], scopeNames: [] };
  }

  const results = await Promise.all(
    names.map(async (name) => {
      try {
        const list = await evolutionApi.findChats(name);
        return list.map((c) => ({ ...c, instanceName: name }));
      } catch (err: unknown) {
        logger.error(`[Chats Route] Erro ao buscar chats para ${name}`, {
          message: err instanceof Error ? err.message : String(err),
        });
        return [];
      }
    })
  );

  return { chats: results.flat(), scopeNames: names };
}

function learnMappingPair(remoteJid: string, altJid: string): void {
  if (remoteJid.includes('@lid') && altJid.endsWith('@s.whatsapp.net')) {
    lidResolver.addMapping(remoteJid, altJid);
  } else if (remoteJid.endsWith('@s.whatsapp.net') && altJid.includes('@lid')) {
    lidResolver.addMapping(altJid, remoteJid);
  }
}

export function learnLidMappingsFromChats(chats: ChatWithInstance[]): void {
  for (const chat of chats) {
    try {
      const lastMsg = chat.lastMessage as LastMessageShape | undefined;
      const altJid = lastMsg?.key?.remoteJidAlt || lastMsg?.key?.participantAlt;
      if (altJid && chat.remoteJid) {
        learnMappingPair(chat.remoteJid, altJid);
      }
    } catch {
      // ignore invalid entries
    }
  }
}

function extractLastMessageText(lastMsg: LastMessageShape | undefined): string {
  if (!lastMsg) return '';
  const reactionBody = lastMsg.message?.reactionMessage?.text
    ? formatReactionBody(lastMsg.message.reactionMessage.text)
    : '';
  return (
    lastMsg.message?.conversation ||
    lastMsg.message?.extendedTextMessage?.text ||
    lastMsg.message?.imageMessage?.caption ||
    reactionBody ||
    lastMsg.text ||
    ''
  );
}

export function normalizeChatTimestamp(value: unknown): number | undefined {
  let n: number;
  if (typeof value === 'number') n = value;
  else if (typeof value === 'string') n = Number(value);
  else if (value && typeof value === 'object') {
    const v = value as { low?: number; high?: number; toNumber?: () => number };
    if (typeof v.toNumber === 'function') n = v.toNumber();
    else if (typeof v.low === 'number')
      n = v.low + (v.high || 0) * 4294967296;
    else return undefined;
  } else return undefined;
  if (!Number.isFinite(n) || n <= 0) return undefined;
  // Evolution/Baileys pode mandar ms; o resto do sistema usa segundos.
  return n > 1e11 ? Math.floor(n / 1000) : Math.floor(n);
}

function extractTimestamp(chat: ChatWithInstance, lastMsg?: LastMessageShape) {
  return (
    normalizeChatTimestamp(lastMsg?.messageTimestamp) ??
    normalizeChatTimestamp(
      chat.updatedAt ? new Date(chat.updatedAt).getTime() : undefined
    )
  );
}

function resolveLidPhone(
  remoteJid: string | undefined,
  lastMsg?: LastMessageShape
): string {
  const jid = remoteJid ?? '';
  const altKey = lastMsg?.key;
  const altJid = altKey?.remoteJidAlt || altKey?.participantAlt || '';
  if (altJid.endsWith('@s.whatsapp.net')) {
    if (jid.includes('@lid')) lidResolver.addMapping(jid, altJid);
    return altJid.split('@')[0];
  }
  const saved = jid.includes('@lid') ? lidResolver.getPhone(jid) : null;
  return saved || jid.split('@')[0] || '';
}

function resolvePhoneAndCanonicalJid(
  remoteJid: string | undefined,
  fallbackId: string | undefined,
  lastMsg?: LastMessageShape
): { phoneNumber: string; canonicalJid: string } {
  const baseJid = remoteJid || fallbackId || '';
  if (remoteJid?.endsWith('@s.whatsapp.net')) {
    return { phoneNumber: remoteJid.split('@')[0], canonicalJid: baseJid };
  }

  const phoneNumber = resolveLidPhone(remoteJid, lastMsg);
  const lidPrefix = remoteJid?.split('@')[0];
  const canonicalJid =
    remoteJid?.includes('@lid') && phoneNumber && phoneNumber !== lidPrefix
      ? `${phoneNumber}@s.whatsapp.net`
      : baseJid;

  return { phoneNumber, canonicalJid };
}

export function normalizeEvolutionChat(
  chat: ChatWithInstance
): NormalizedChatItem {
  const lastMsg = chat.lastMessage as LastMessageShape | undefined;
  const rawRemoteJid = chat.remoteJid || chat.jid;
  const { phoneNumber, canonicalJid } = resolvePhoneAndCanonicalJid(
    rawRemoteJid,
    chat.id,
    lastMsg
  );
  const displayName =
    chat.pushName && !chat.pushName.includes('@')
      ? chat.pushName
      : phoneNumber
        ? `+${phoneNumber}`
        : rawRemoteJid?.split('@')[0] || 'Desconhecido';

  return {
    id: canonicalJid,
    name: displayName,
    unreadCount: chat.unreadCount || 0,
    conversationTimestamp: extractTimestamp(chat, lastMsg),
    lastMessage: extractLastMessageText(lastMsg),
    phoneNumber: phoneNumber || undefined,
    pushName: chat.pushName || null,
    profilePicUrl: chat.profilePicUrl || null,
    remoteJid: canonicalJid,
    instanceName: chat.instanceName || undefined,
    hasInboundMessage: lastMsg?.key?.fromMe === false,
  };
}

export async function loadLocalMappedChats(
  scopeNames: string[]
): Promise<NormalizedChatItem[]> {
  try {
    const summaries = await getLocalChatSummaries(scopeNames);
    return summaries.map((s) => {
      const resolvedPhone =
        s.phone ||
        (s.remoteJid.endsWith('@lid')
          ? lidResolver.getPhone(s.remoteJid)
          : null);
      const canonicalJid =
        resolvedPhone && s.remoteJid.endsWith('@lid')
          ? `${resolvedPhone}@s.whatsapp.net`
          : s.remoteJid;
      const name =
        s.pushName && !s.pushName.includes('@')
          ? s.pushName
          : resolvedPhone
            ? `+${resolvedPhone}`
            : s.remoteJid.split('@')[0];
      return {
        id: canonicalJid,
        name,
        unreadCount: 0,
        conversationTimestamp: s.lastTimestamp,
        lastMessage: s.lastBody,
        phoneNumber: resolvedPhone || undefined,
        pushName: s.pushName || null,
        profilePicUrl: null,
        remoteJid: canonicalJid,
        instanceName: s.instanceName,
        hasInboundMessage: s.lastFromMe === false,
      };
    });
  } catch (err: unknown) {
    logger.error('[Chats Route] Erro ao buscar histórico local de conversas', {
      message: err instanceof Error ? err.message : String(err),
    });
    return [];
  }
}
