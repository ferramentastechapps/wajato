import { prisma } from './prisma';
import { logger } from './logger';
import { lidResolver } from './lid-resolver';
import { sentMessagesCache } from './sent-messages-cache';
import { expandBrazilianPhoneVariants } from './chat-phone';
import { cancelDebouncedMessages } from './chatbot/cooldown-and-debounce';

export const MANUAL_CHATBOT_PAUSE_MS = 30 * 60 * 1000;

/**
 * Extrai apenas os dígitos do telefone/identificador de um JID ou número bruto,
 * removendo sufixos de dispositivo multi-device (ex.: `5511999999999:12@s.whatsapp.net`).
 */
export function normalizeJidPhone(jidOrPhone: string): string {
  const userPart = jidOrPhone.includes('@')
    ? jidOrPhone.split('@')[0].split(':')[0]
    : jidOrPhone;
  return userPart.replace(/\D/g, '');
}

/**
 * Resolve o telefone alvo de uma conversa individual (@s.whatsapp.net, @lid ou número bruto)
 * para pausar o chatbot. Retorna `null` para grupos (@g.us) ou alvos inválidos.
 */
export function resolveTargetPhoneFromJid(params: {
  remoteJid: string;
  altJid?: string | null;
}): string | null {
  const { remoteJid, altJid } = params;
  if (
    !remoteJid ||
    remoteJid.endsWith('@g.us') ||
    remoteJid === 'status@broadcast'
  ) {
    return null;
  }

  let targetJid = remoteJid;
  if (
    !remoteJid.endsWith('@s.whatsapp.net') &&
    altJid &&
    altJid.includes('@s.whatsapp.net')
  ) {
    targetJid = altJid;
  }

  if (targetJid.endsWith('@lid')) {
    const lidClean = `${targetJid.split('@')[0].split(':')[0]}@lid`;
    const resolved = lidResolver.getPhone(lidClean);
    if (resolved) {
      const cleanResolved = resolved.replace(/\D/g, '');
      if (cleanResolved.length >= 8) return cleanResolved;
    }
  }

  const clean = normalizeJidPhone(targetJid);
  return clean.length >= 8 ? clean : null;
}

/**
 * Pausa o chatbot/IA do contato por 30 minutos (ou duração informada),
 * cobrindo todas as variantes brasileiras do telefone (com/sem 55 e 9º dígito)
 * e cancelando respostas pendentes no debounce.
 */
export async function pauseChatbotForPhone(
  rawPhone: string,
  durationMs: number = MANUAL_CHATBOT_PAUSE_MS
): Promise<Date | null> {
  const cleanPhone = rawPhone.replace(/\D/g, '');
  if (cleanPhone.length < 8) return null;

  const pausedUntil = new Date(Date.now() + durationMs);
  const variants = expandBrazilianPhoneVariants(cleanPhone);

  cancelDebouncedMessages(variants.length > 0 ? variants : [cleanPhone]);

  try {
    if (
      typeof prisma.contact?.findMany === 'function' &&
      typeof prisma.contact?.updateMany === 'function' &&
      variants.length > 0
    ) {
      const existing = await prisma.contact.findMany({
        where: { phone: { in: variants } },
        select: { id: true },
      });

      if (existing.length > 0) {
        await prisma.contact.updateMany({
          where: { id: { in: existing.map((c) => c.id) } },
          data: { chatbotPausedUntil: pausedUntil },
        });
        return pausedUntil;
      }
    }

    if (typeof prisma.contact?.upsert === 'function') {
      await prisma.contact.upsert({
        where: { phone: cleanPhone },
        update: { chatbotPausedUntil: pausedUntil },
        create: {
          phone: cleanPhone,
          name: `+${cleanPhone}`,
          chatbotPausedUntil: pausedUntil,
        },
      });
    }
    return pausedUntil;
  } catch (err: unknown) {
    logger.error('[ChatbotPause] Erro ao pausar chatbot para contato', {
      phone: cleanPhone,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

/**
 * Remove a pausa manual do chatbot/IA para o contato (em todas as variantes BR).
 */
export async function unpauseChatbotForPhone(rawPhone: string): Promise<void> {
  const cleanPhone = rawPhone.replace(/\D/g, '');
  if (cleanPhone.length < 8) return;

  const variants = expandBrazilianPhoneVariants(cleanPhone);
  const targets = variants.length > 0 ? variants : [cleanPhone];
  try {
    if (typeof prisma.contact?.updateMany === 'function') {
      await prisma.contact.updateMany({
        where: { phone: { in: targets } },
        data: { chatbotPausedUntil: null },
      });
    }
  } catch (err: unknown) {
    logger.warn('[ChatbotPause] Erro ao retomar chatbot para contato', {
      phone: cleanPhone,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Verifica se o contato (em qualquer variante brasileira do número) está com a IA pausada.
 */
export async function isPhoneChatbotPaused(rawPhone: string): Promise<boolean> {
  const cleanPhone = rawPhone.replace(/\D/g, '');
  if (!cleanPhone) return false;

  const now = new Date();
  try {
    if (typeof prisma.contact?.findMany === 'function') {
      const variants = expandBrazilianPhoneVariants(cleanPhone);
      if (variants.length > 0) {
        const contacts = await prisma.contact.findMany({
          where: { phone: { in: variants } },
          select: { chatbotPausedUntil: true },
        });
        return contacts.some((c) =>
          Boolean(c.chatbotPausedUntil && c.chatbotPausedUntil > now)
        );
      }
    }
    if (typeof prisma.contact?.findUnique === 'function') {
      const contact = await prisma.contact.findUnique({
        where: { phone: cleanPhone },
        select: { chatbotPausedUntil: true },
      });
      return Boolean(
        contact?.chatbotPausedUntil && contact.chatbotPausedUntil > now
      );
    }
  } catch (err: unknown) {
    logger.warn('[ChatbotPause] Falha ao verificar pausa do chatbot', {
      phone: cleanPhone,
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return false;
}

/**
 * Processa mensagem enviada pela própria instância (`fromMe = true`) no webhook:
 * pausa a IA por 30 minutos caso a mensagem NÃO tenha sido disparada automaticamente pelo sistema.
 */
export async function handleOutgoingManualPauseFromWebhook(params: {
  remoteJid: string;
  altJid?: string | null;
  incomingMessageId?: string | null;
  messageText?: string | null;
}): Promise<Date | null> {
  const { remoteJid, altJid, incomingMessageId, messageText } = params;

  const isSystem = incomingMessageId
    ? await sentMessagesCache.has(incomingMessageId)
    : false;
  if (isSystem) {
    // Mantém a chave no Redis até expirar pelo TTL (1h) para evitar falsos positivos
    // quando a Evolution entrega o mesmo envio em eventos duplicados ou SEND_MESSAGE + MESSAGES_UPSERT.
    return null;
  }

  const phone = resolveTargetPhoneFromJid({ remoteJid, altJid });
  if (!phone) return null;

  const isPendingSystemSend =
    typeof sentMessagesCache.hasPendingSend === 'function'
      ? await sentMessagesCache.hasPendingSend(phone, messageText)
      : false;
  if (isPendingSystemSend) {
    return null;
  }

  const pausedUntil = await pauseChatbotForPhone(phone);
  if (pausedUntil) {
    logger.info(
      `[Webhook] Chatbot pausado para ${phone} até ${pausedUntil.toISOString()} devido a resposta manual.`
    );
  }
  return pausedUntil;
}
