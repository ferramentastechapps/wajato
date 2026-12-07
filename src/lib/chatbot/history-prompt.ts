import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { lidResolver } from '../lid-resolver';
import { summarizeOlderHistory } from '../chatbot-memory';
import { getLocalMessages } from '../chat-store';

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
    const messages = await evolutionApi.findMessages(instanceName, jid, 12);
    let finalMessages = Array.isArray(messages) ? messages : [];

    let otherJid: string | null = null;
    if (jid.endsWith('@s.whatsapp.net')) {
      const lid = lidResolver.getLid(jid.split('@')[0]);
      if (lid) otherJid = lid;
    }

    if (otherJid) {
      try {
        const otherMessages = await evolutionApi.findMessages(
          instanceName,
          otherJid,
          12
        );
        if (Array.isArray(otherMessages) && otherMessages.length > 0) {
          const merged = [...finalMessages, ...otherMessages];
          const unique = new Map<string, any>();
          for (const msg of merged) {
            const id = msg.key?.id;
            if (
              id &&
              (!unique.has(id) ||
                (msg.messageTimestamp && !unique.get(id).messageTimestamp))
            ) {
              unique.set(id, msg);
            }
          }
          finalMessages = Array.from(unique.values());
        }
      } catch {}
    }

    if (finalMessages.length === 0) {
      try {
        const localMain = await getLocalMessages(instanceName, jid, 12);
        let localMerged: any[] = Array.isArray(localMain) ? localMain : [];
        if (otherJid) {
          const localOther = await getLocalMessages(instanceName, otherJid, 12);
          if (Array.isArray(localOther) && localOther.length > 0) {
            localMerged = [...localMerged, ...localOther];
          }
        }
        if (localMerged.length > 0) finalMessages = localMerged;
      } catch {}
    }

    const sortedMessages = finalMessages.sort(
      (a: any, b: any) =>
        Number(a.messageTimestamp || 0) - Number(b.messageTimestamp || 0)
    );

    const normalizedList = sortedMessages
      .map((m: any) => {
        const fromMe = Boolean(m.key?.fromMe);
        const msgText =
          m.message?.conversation ||
          m.message?.extendedTextMessage?.text ||
          m.text ||
          '';
        if (!msgText.trim()) return null;
        return {
          role: (fromMe ? 'model' : 'user') as 'model' | 'user',
          text: msgText.trim(),
        };
      })
      .filter(Boolean) as Array<{ role: 'model' | 'user'; text: string }>;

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
