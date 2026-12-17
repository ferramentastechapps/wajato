import { prisma } from '@/lib/prisma';
import { formatReactionBody } from '@/lib/chatbot/reactions';
import { lidResolver } from '@/lib/lid-resolver';
import {
  firstNonEmpty,
  type WebhookMessageContent,
  type WebhookMessageData,
  type WebhookMessageInfo,
  type WebhookPayload,
  type WebhookPayloadData,
} from '@/lib/webhook/types';

/**
 * Normaliza um número de telefone removendo DDI duplicado, + e espaços.
 * Ex: "+5516982027796" -> "5516982027796"
 */
export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '');
}

/**
 * Compara dois números de telefone de forma flexível, tolerando a presença
 * ou ausência do 9º dígito (Brasil) e prefixos/DDI.
 */
export function matchBrazilianPhone(phone1: string, phone2: string): boolean {
  const p1 = phone1.replace(/\D/g, '');
  const p2 = phone2.replace(/\D/g, '');

  if (p1 === p2) return true;

  const clean1 = p1.startsWith('55') ? p1.slice(2) : p1;
  const clean2 = p2.startsWith('55') ? p2.slice(2) : p2;

  if (clean1.length >= 10 && clean2.length >= 10) {
    const ddd1 = clean1.slice(0, 2);
    const num1 = clean1.slice(2);
    const ddd2 = clean2.slice(0, 2);
    const num2 = clean2.slice(2);

    if (ddd1 === ddd2) {
      const norm1 =
        num1.length === 9 && num1.startsWith('9') ? num1.slice(1) : num1;
      const norm2 =
        num2.length === 9 && num2.startsWith('9') ? num2.slice(1) : num2;
      return norm1 === norm2;
    }
  }
  return false;
}

/**
 * Extrai o telefone normalizado a partir de um JID (@s.whatsapp.net ou @lid).
 */
export function resolvePhoneFromJid(jid: string): string {
  let phone = normalizePhone(jid.split('@')[0]);
  if (jid.endsWith('@lid')) {
    const resolved = lidResolver.getPhone(jid);
    if (resolved) {
      phone = resolved;
    }
  }
  return phone;
}

async function lookupDbInstanceName(candidate: string): Promise<string | null> {
  try {
    const dbInst = await prisma.whatsAppInstance.findFirst({
      where: { OR: [{ name: candidate }, { id: candidate }] },
      select: { name: true },
    });
    return dbInst?.name ?? null;
  } catch {
    return null;
  }
}

async function lookupConnectedInstanceName(): Promise<string | undefined> {
  try {
    const single = await prisma.whatsAppInstance.findFirst({
      where: { status: 'CONNECTED' },
      select: { name: true },
    });
    return single?.name;
  } catch {
    return undefined;
  }
}

/**
 * Resolve o nome oficial da instância no banco a partir do payload/data do webhook.
 */
export async function resolveWebhookInstanceName(
  payload: WebhookPayload,
  data?: WebhookPayloadData | null
): Promise<string | undefined> {
  let instanceName =
    firstNonEmpty([
      payload.instance,
      data?.instance,
      payload.instanceName,
      data?.instanceName,
      payload.name,
      data?.name,
    ]) ?? undefined;

  if (instanceName) {
    const resolved = await lookupDbInstanceName(instanceName);
    if (resolved) instanceName = resolved;
  }

  if (!instanceName) {
    instanceName = await lookupConnectedInstanceName();
  }

  return instanceName;
}

/**
 * Extrai a lista de mensagens nos 3 formatos suportados pela Evolution API.
 */
export function extractMessagesArray(
  data: WebhookPayloadData | WebhookMessageData[] | null | undefined
): WebhookMessageData[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.messages)) return data.messages;
  if (data.key) return [data];
  return [data];
}

/**
 * Aprende o mapeamento LID <-> telefone quando o JID alternativo acompanha a mensagem.
 */
export function learnLidMapping(remoteJid: string, altJid: unknown): void {
  try {
    if (!altJid || !remoteJid) return;
    const altStr = String(altJid);
    if (remoteJid.endsWith('@lid') && altStr.endsWith('@s.whatsapp.net')) {
      lidResolver.addMapping(remoteJid, altStr);
    } else if (
      remoteJid.endsWith('@s.whatsapp.net') &&
      altStr.endsWith('@lid')
    ) {
      lidResolver.addMapping(altStr, remoteJid);
    }
  } catch {}
}

function resolveMediaPlaceholder(msgObj: WebhookMessageContent): string | null {
  const placeholders: Array<[unknown, string]> = [
    [msgObj.audioMessage, '[Áudio]'],
    [msgObj.imageMessage, '[Imagem]'],
    [msgObj.videoMessage, '[Vídeo]'],
    [msgObj.stickerMessage, '[Figurinha]'],
    [msgObj.documentMessage, '[Documento]'],
  ];
  for (const [field, label] of placeholders) {
    if (field) return label;
  }
  return null;
}

/**
 * Extrai o corpo legível para o histórico local de conversas (inclui rótulos de mídia).
 */
export function extractRecordBody(
  msg: WebhookMessageContent | string | null | undefined,
  messageData: WebhookMessageData | null | undefined
): string {
  if (typeof msg === 'string' && msg.length > 0) return msg;
  const msgObj = msg && typeof msg === 'object' ? msg : {};
  const reactionBody = msgObj.reactionMessage?.text
    ? formatReactionBody(msgObj.reactionMessage.text)
    : null;
  return (
    firstNonEmpty([
      msgObj.conversation,
      msgObj.extendedTextMessage?.text,
      msgObj.imageMessage?.caption,
      msgObj.videoMessage?.caption,
      reactionBody,
      resolveMediaPlaceholder(msgObj),
      messageData?.text,
      messageData?.body,
    ]) ?? ''
  );
}

/**
 * Extrai o conteúdo textual/caption da mensagem recebida.
 */
export function extractMessageText(
  msg: WebhookMessageContent | string | null | undefined,
  messageData: WebhookMessageData | null | undefined
): string {
  if (typeof msg === 'string' && msg.length > 0) return msg;
  const msgObj = msg && typeof msg === 'object' ? msg : {};
  return (
    firstNonEmpty([
      msgObj.conversation,
      msgObj.extendedTextMessage?.text,
      msgObj.imageMessage?.caption,
      msgObj.videoMessage?.caption,
      msgObj.reactionMessage?.text,
      messageData?.text,
      messageData?.body,
    ]) ?? ''
  );
}

/**
 * Extrai o pushName do contato/grupo a partir dos campos possíveis do payload.
 */
export function extractPushName(
  info: WebhookMessageInfo | null | undefined,
  messageData: WebhookMessageData | null | undefined,
  data: WebhookPayloadData | null | undefined,
  payload: WebhookPayload | null | undefined
): string | null {
  return firstNonEmpty([
    info?.PushName,
    info?.pushName,
    messageData?.pushName,
    messageData?.notifyName,
    data?.pushName,
    payload?.pushName,
  ]);
}
