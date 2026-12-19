import { prisma } from '../prisma';
import { getPhoneCandidates } from '../repositories/subscription-repository';

const CHECKOUT_LINK_REGEX =
  /https?:\/\/painelplus\.site\/#\/checkout\/[^\s*_)`"'<>]+/gi;

/** Troca qualquer link de checkout do Painel Plus no texto pelo link correto. */
export function replaceCheckoutLinks(text: string, payUrl: string): string {
  return text.replace(CHECKOUT_LINK_REGEX, payUrl);
}

/** Extrai o último link de checkout do Painel Plus presente em um texto. */
export function extractLatestCheckoutLink(
  text: string | null | undefined
): string | null {
  if (!text) return null;
  const matches = text.match(CHECKOUT_LINK_REGEX);
  return matches?.length ? matches[matches.length - 1] : null;
}

async function findCheckoutLinkInChatMessages(
  validPhones: string[]
): Promise<string | null> {
  try {
    const chatRows = await prisma.chatMessage?.findMany?.({
      where: {
        body: { contains: 'painelplus.site/#/checkout/' },
        OR: [
          { phone: { in: validPhones } },
          ...validPhones.map((p) => ({ remoteJid: `${p}@s.whatsapp.net` })),
        ],
      },
      orderBy: { timestamp: 'desc' },
      take: 10,
      select: { body: true },
    });
    for (const row of chatRows || []) {
      const found = extractLatestCheckoutLink(row.body);
      if (found) return found;
    }
  } catch {
    // ignore in mocked environments or missing tables
  }
  return null;
}

async function findCheckoutLinkInChatbotLogs(
  validPhones: string[]
): Promise<string | null> {
  try {
    const logRows = await prisma.chatbotLog?.findMany?.({
      where: {
        phone: { in: validPhones },
        OR: [
          { messageOut: { contains: 'painelplus.site/#/checkout/' } },
          { messageIn: { contains: 'painelplus.site/#/checkout/' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { messageOut: true, messageIn: true },
    });
    for (const row of logRows || []) {
      const found =
        extractLatestCheckoutLink(row.messageOut) ||
        extractLatestCheckoutLink(row.messageIn);
      if (found) return found;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Procura o link de checkout do Painel Plus mais recente na conversa do cliente
 * (mensagem atual, histórico do chat local e logs do chatbot).
 */
export async function findConversationCheckoutLink(
  phone: string,
  extraText?: string | null
): Promise<string | null> {
  const fromExtra = extractLatestCheckoutLink(extraText);
  if (fromExtra) return fromExtra;

  const candidates = getPhoneCandidates(phone);
  const rawDigits = phone.replace(/\D/g, '');
  const validPhones = (candidates.length > 0 ? candidates : [rawDigits]).filter(
    Boolean
  );
  if (validPhones.length === 0) return null;

  return (
    (await findCheckoutLinkInChatMessages(validPhones)) ||
    (await findCheckoutLinkInChatbotLogs(validPhones))
  );
}
