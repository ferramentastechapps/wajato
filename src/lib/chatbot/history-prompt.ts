import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import type { EvolutionMessageRecord } from '../evolution/types';
import { lidResolver } from '../lid-resolver';
import { summarizeOlderHistory } from '../chatbot-memory';
import { formatReactionBody } from './reactions';
import { getLocalMessages } from '../chat-store';

interface HistoryMessageLike {
  key?: { id?: string; fromMe?: boolean };
  messageTimestamp?: number | string;
  message?: {
    conversation?: string;
    extendedTextMessage?: { text?: string };
    imageMessage?: { caption?: string };
    videoMessage?: { caption?: string };
    audioMessage?: Record<string, unknown>;
    stickerMessage?: Record<string, unknown>;
    documentMessage?: { fileName?: string; title?: string };
    reactionMessage?: { text?: string };
  };
  text?: string;
}

function mergeByMessageId(
  primary: HistoryMessageLike[],
  secondary: HistoryMessageLike[]
): HistoryMessageLike[] {
  const merged = [...primary, ...secondary];
  const unique = new Map<string, HistoryMessageLike>();
  for (const msg of merged) {
    const id = msg.key?.id;
    if (!id) continue;
    const prev = unique.get(id);
    if (!prev || (msg.messageTimestamp && !prev.messageTimestamp)) {
      unique.set(id, msg);
    }
  }
  return Array.from(unique.values());
}

async function fetchEvolutionMergedHistory(
  instanceName: string,
  jid: string,
  otherJid: string | null
): Promise<HistoryMessageLike[]> {
  const messages = await evolutionApi.findMessages(instanceName, jid, 12);
  const primary: HistoryMessageLike[] = Array.isArray(messages)
    ? (messages as EvolutionMessageRecord[])
    : [];
  if (!otherJid) return primary;

  try {
    const otherMessages = await evolutionApi.findMessages(
      instanceName,
      otherJid,
      12
    );
    if (Array.isArray(otherMessages) && otherMessages.length > 0) {
      return mergeByMessageId(
        primary,
        otherMessages as EvolutionMessageRecord[]
      );
    }
  } catch {}
  return primary;
}

async function loadLocalFallbackHistory(
  instanceName: string,
  jid: string,
  otherJid: string | null
): Promise<HistoryMessageLike[]> {
  try {
    const localMain = await getLocalMessages(instanceName, jid, 12);
    let localMerged: HistoryMessageLike[] = Array.isArray(localMain)
      ? localMain
      : [];
    if (otherJid) {
      const localOther = await getLocalMessages(instanceName, otherJid, 12);
      if (Array.isArray(localOther) && localOther.length > 0) {
        localMerged = [...localMerged, ...localOther];
      }
    }
    return localMerged;
  } catch {
    return [];
  }
}

function normalizeHistoryMessages(
  messages: HistoryMessageLike[]
): Array<{ role: 'model' | 'user'; text: string }> {
  const sorted = [...messages].sort(
    (a, b) => Number(a.messageTimestamp || 0) - Number(b.messageTimestamp || 0)
  );
  const out: Array<{ role: 'model' | 'user'; text: string }> = [];
  for (const m of sorted) {
    const fromMe = Boolean(m.key?.fromMe);
    const msgObj = m.message;
    const reactionText = msgObj?.reactionMessage?.text
      ? formatReactionBody(msgObj.reactionMessage.text)
      : '';
    const mediaText = msgObj?.imageMessage
      ? msgObj.imageMessage.caption
        ? `[Imagem]: ${msgObj.imageMessage.caption}`
        : '[Imagem]'
      : msgObj?.videoMessage
        ? msgObj.videoMessage.caption
          ? `[Vídeo]: ${msgObj.videoMessage.caption}`
          : '[Vídeo]'
        : msgObj?.audioMessage
          ? m.text
            ? `[Áudio]: ${m.text}`
            : '[Áudio]'
          : msgObj?.stickerMessage
            ? '[Figurinha]'
            : msgObj?.documentMessage
              ? `[Documento${msgObj.documentMessage.fileName ? `: ${msgObj.documentMessage.fileName}` : ''}]`
              : '';
    const rawText =
      msgObj?.conversation ||
      msgObj?.extendedTextMessage?.text ||
      mediaText ||
      reactionText ||
      m.text ||
      '';
    if (rawText.trim()) {
      out.push({
        role: fromMe ? 'model' : 'user',
        text: rawText.trim(),
      });
    }
  }
  return out;
}

/**
 * Monta o histórico recente de conversa (Evolution -> histórico local -> ChatbotLog)
 * resumindo mensagens mais antigas quando a thread passa de 5 mensagens.
 */
export async function buildChatHistoryPrompt(params: {
  phone: string;
  instanceName: string;
  apiKey: string;
  aiModel?: string;
}): Promise<string> {
  const { phone, instanceName, apiKey, aiModel } = params;
  try {
    const jid = phone.includes('@') ? phone : `${phone}@s.whatsapp.net`;
    const otherJid = jid.endsWith('@s.whatsapp.net')
      ? lidResolver.getLid(jid.split('@')[0])
      : null;

    let finalMessages = await fetchEvolutionMergedHistory(
      instanceName,
      jid,
      otherJid
    );
    if (finalMessages.length === 0) {
      finalMessages = await loadLocalFallbackHistory(
        instanceName,
        jid,
        otherJid
      );
    }

    const normalizedList = normalizeHistoryMessages(finalMessages);
    if (normalizedList.length > 5) {
      const olderPart = normalizedList.slice(0, normalizedList.length - 4);
      const recentPart = normalizedList.slice(normalizedList.length - 4);
      const summary = await summarizeOlderHistory(olderPart, apiKey, aiModel);
      const recentText = recentPart
        .map((m) =>
          m.role === 'model' ? `Você: ${m.text}` : `Cliente: ${m.text}`
        )
        .join('\n');
      return summary
        ? `[Resumo do início do diálogo]: ${summary}\n\n[Mensagens mais recentes]:\n${recentText}`
        : recentText;
    }

    return normalizedList
      .map((m) =>
        m.role === 'model' ? `Você: ${m.text}` : `Cliente: ${m.text}`
      )
      .join('\n');
  } catch {
    const recentLogs = await prisma.chatbotLog.findMany({
      where: { phone },
      orderBy: { createdAt: 'desc' },
      take: 6,
    });
    return recentLogs
      .reverse()
      .map((l) => `Cliente: ${l.messageIn}\nVocê: ${l.messageOut}`)
      .join('\n');
  }
}
