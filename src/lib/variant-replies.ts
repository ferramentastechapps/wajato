// Textos das respostas atribuídas a cada variação da mensagem da campanha.
//
// A atribuição acontece no webhook: quando uma mensagem direta chega, o
// último MessageLog enviado àquele contato (últimos 7 dias) ainda sem
// resposta ganha repliedAt = instante do processamento. A mensagem que
// disparou a atribuição é a recebida daquele contato cujo timestamp do
// WhatsApp está mais próximo de repliedAt, dentro da janela
// [sentAt, repliedAt] — é esse texto que o painel mostra ao expandir a
// variação, para o dono ler se o contato aceitou ou recusou.

import { LEGACY_VARIANT_LABEL } from './variant-stats';

export interface RepliedLogRow {
  variantText: string | null;
  sentAt: Date | string;
  repliedAt: Date | string;
  contactName: string | null;
  contactPhone: string;
}

export interface InboundMessageRow {
  phone: string | null;
  remoteJid: string;
  body: string;
  /** epoch em segundos (formato gravado em ChatMessage) */
  timestamp: number;
}

export interface VariantReply {
  contactName: string | null;
  phone: string;
  /** ISO — instante em que a resposta foi atribuída (repliedAt do envio) */
  repliedAt: string;
  /** null quando o texto não foi encontrado no histórico local */
  text: string | null;
}

export interface VariantReplyGroup {
  variantText: string;
  legacy: boolean;
  replies: VariantReply[];
}

// Tolerâncias do casamento (segundos): o timestamp do WhatsApp e o relógio
// do servidor podem divergir um pouco, e o repliedAt é gravado no
// processamento do webhook, segundos depois da mensagem chegar.
export const REPLY_SENT_TOLERANCE_SEC = 60;
export const REPLY_AFTER_TOLERANCE_SEC = 120;

function digits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Mesmo telefone tolerando DDI 55 e o 9º dígito brasileiro. */
export function samePhone(a: string, b: string): boolean {
  const p1 = digits(a);
  const p2 = digits(b);
  if (!p1 || !p2) return false;
  if (p1 === p2) return true;

  const clean1 = p1.startsWith('55') ? p1.slice(2) : p1;
  const clean2 = p2.startsWith('55') ? p2.slice(2) : p2;
  if (clean1.length >= 10 && clean2.length >= 10) {
    const ddd1 = clean1.slice(0, 2);
    const num1 = clean1.slice(2);
    const ddd2 = clean2.slice(0, 2);
    const num2 = clean2.slice(2);
    if (ddd1 === ddd2) {
      const norm1 = num1.length === 9 && num1.startsWith('9') ? num1.slice(1) : num1;
      const norm2 = num2.length === 9 && num2.startsWith('9') ? num2.slice(1) : num2;
      return norm1 === norm2;
    }
  }
  return false;
}

function messageBelongsToContact(msg: InboundMessageRow, contactPhone: string): boolean {
  if (msg.phone && samePhone(msg.phone, contactPhone)) return true;
  if (msg.remoteJid.endsWith('@s.whatsapp.net')) {
    return samePhone(msg.remoteJid.split('@')[0], contactPhone);
  }
  return false;
}

function pickReplyText(log: RepliedLogRow, messages: InboundMessageRow[]): string | null {
  const sentSec = Math.floor(new Date(log.sentAt).getTime() / 1000);
  const repliedSec = Math.floor(new Date(log.repliedAt).getTime() / 1000);

  let best: InboundMessageRow | null = null;
  let bestDist = Infinity;
  for (const msg of messages) {
    if (msg.timestamp < sentSec - REPLY_SENT_TOLERANCE_SEC) continue;
    if (msg.timestamp > repliedSec + REPLY_AFTER_TOLERANCE_SEC) continue;
    if (!messageBelongsToContact(msg, log.contactPhone)) continue;
    const dist = Math.abs(msg.timestamp - repliedSec);
    if (dist < bestDist || (dist === bestDist && best !== null && msg.timestamp < best.timestamp)) {
      best = msg;
      bestDist = dist;
    }
  }
  return best && best.body ? best.body : null;
}

/**
 * Agrupa as respostas pelos textos das variações (mesma chave de
 * aggregateVariantStats: variantText, ou o rótulo legado quando o envio é
 * anterior à medição). Um item por log respondido — a contagem de cada
 * grupo é, por construção, igual ao contador de respostas da variação.
 * Dentro do grupo, respostas da mais recente para a mais antiga.
 */
export function collectVariantReplies(
  logs: RepliedLogRow[],
  messages: InboundMessageRow[]
): VariantReplyGroup[] {
  const byText = new Map<string, VariantReplyGroup>();

  for (const log of logs) {
    const legacy = !log.variantText;
    const key = log.variantText || LEGACY_VARIANT_LABEL;
    let group = byText.get(key);
    if (!group) {
      group = { variantText: key, legacy, replies: [] };
      byText.set(key, group);
    }
    group.replies.push({
      contactName: log.contactName,
      phone: log.contactPhone,
      repliedAt: new Date(log.repliedAt).toISOString(),
      text: pickReplyText(log, messages),
    });
  }

  for (const group of byText.values()) {
    group.replies.sort((a, b) => b.repliedAt.localeCompare(a.repliedAt));
  }
  return Array.from(byText.values());
}
