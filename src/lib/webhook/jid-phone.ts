import { prisma } from '@/lib/prisma';
import { lidResolver } from '@/lib/lid-resolver';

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

  // Extrai o DDD + número (remove o prefixo 55 se houver)
  const clean1 = p1.startsWith('55') ? p1.slice(2) : p1;
  const clean2 = p2.startsWith('55') ? p2.slice(2) : p2;

  if (clean1.length >= 10 && clean2.length >= 10) {
    const ddd1 = clean1.slice(0, 2);
    const num1 = clean1.slice(2);
    const ddd2 = clean2.slice(0, 2);
    const num2 = clean2.slice(2);

    if (ddd1 === ddd2) {
      // Normaliza removendo o '9' se o número tiver 9 dígitos e começar com '9'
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

/**
 * Resolve o nome oficial da instância no banco a partir do payload/data do webhook.
 */
export async function resolveWebhookInstanceName(
  payload: any,
  data: any
): Promise<string | undefined> {
  let instanceName =
    payload.instance ||
    data?.instance ||
    payload.instanceName ||
    data?.instanceName ||
    payload.name ||
    data?.name;

  if (instanceName) {
    try {
      const dbInst = await prisma.whatsAppInstance.findFirst({
        where: {
          OR: [{ name: instanceName }, { id: instanceName }],
        },
        select: { name: true },
      });
      if (dbInst?.name) {
        instanceName = dbInst.name;
      }
    } catch {}
  }

  if (!instanceName) {
    try {
      const single = await prisma.whatsAppInstance.findFirst({
        where: { status: 'CONNECTED' },
        select: { name: true },
      });
      if (single?.name) instanceName = single.name;
    } catch {}
  }

  return instanceName;
}

/**
 * Extrai a lista de mensagens nos 3 formatos suportados pela Evolution API.
 */
export function extractMessagesArray(data: any): any[] {
  if (Array.isArray(data?.messages)) return data.messages;
  if (data?.key) return [data];
  if (Array.isArray(data)) return data;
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

/**
 * Extrai o corpo legível para o histórico local de conversas (inclui rótulos de mídia).
 */
export function extractRecordBody(msg: any, messageData: any): string {
  return (
    (typeof msg === 'string' ? msg : '') ||
    msg?.conversation ||
    msg?.extendedTextMessage?.text ||
    msg?.imageMessage?.caption ||
    msg?.videoMessage?.caption ||
    (msg?.audioMessage ? '[Áudio]' : '') ||
    (msg?.imageMessage ? '[Imagem]' : '') ||
    (msg?.videoMessage ? '[Vídeo]' : '') ||
    (msg?.stickerMessage ? '[Figurinha]' : '') ||
    (msg?.documentMessage ? '[Documento]' : '') ||
    messageData?.text ||
    messageData?.body ||
    ''
  );
}

/**
 * Extrai o conteúdo textual/caption da mensagem recebida.
 */
export function extractMessageText(msg: any, messageData: any): string {
  return (
    (typeof msg === 'string' ? msg : '') ||
    msg?.conversation ||
    msg?.extendedTextMessage?.text ||
    msg?.imageMessage?.caption ||
    msg?.videoMessage?.caption ||
    msg?.reactionMessage?.text ||
    messageData?.text ||
    messageData?.body ||
    ''
  );
}

/**
 * Extrai o pushName do contato/grupo a partir dos campos possíveis do payload.
 */
export function extractPushName(
  info: any,
  messageData: any,
  data: any,
  payload: any
): string | null {
  return (
    info?.PushName ||
    info?.pushName ||
    messageData?.pushName ||
    messageData?.notifyName ||
    data?.pushName ||
    payload?.pushName ||
    null
  );
}
