/**
 * Transições de status de mensagens enviadas (MessageLog).
 *
 * Centraliza o parsing dos eventos de confirmação de entrega/leitura:
 * - Evolution Go (whatsmeow): evento "Receipt" com state e MessageIDs[]
 * - Evolution Node (Baileys): MESSAGES_UPDATE com status numérico/string
 *
 * Restaurado após o merge c500224 ter revertido os commits ed0ca16/ac567b1:
 * sem o messageId salvo no envio e sem processar o Receipt da Go, os
 * contadores de Entregues/Lidas do painel ficavam eternamente em 0.
 */

export type DeliveryTarget = 'DELIVERED' | 'READ';
export type StatusTarget = DeliveryTarget | 'FAILED';

const STATUS_ORDER: Record<string, number> = {
  PENDING: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
};

/**
 * Interpreta o estado de um Receipt da Evolution Go.
 * whatsmeow usa "" para "entregue"; a Go preenche payload.state com
 * "Delivered" | "Read" | "ReadSelf" | "Played". Retorna null quando o
 * estado não representa entrega nem leitura (ex.: "Sent").
 */
export function parseGoReceiptState(rawState: unknown): DeliveryTarget | null {
  const normalized = String(rawState ?? '')
    .trim()
    .toLowerCase();
  if (
    normalized === 'read' ||
    normalized === 'read-self' ||
    normalized === 'readself' ||
    normalized === 'played' ||
    normalized === 'played-self' ||
    normalized === 'playedself'
  ) {
    return 'READ';
  }
  if (normalized === 'delivered' || normalized === '') {
    return 'DELIVERED';
  }
  return null;
}

export interface GoReceiptPayload {
  MessageIDs?: unknown;
  messageIds?: unknown;
  MessageID?: unknown;
  messageId?: unknown;
  [key: string]: unknown;
}

/**
 * Extrai os IDs de mensagem confirmados por um Receipt da Evolution Go,
 * tolerando as variações de formato do payload (MessageIDs, messageIds,
 * MessageID, messageId).
 */
export function extractReceiptMessageIds(
  data: GoReceiptPayload | null | undefined
): string[] {
  const raw: unknown[] = Array.isArray(data?.MessageIDs)
    ? data.MessageIDs
    : Array.isArray(data?.messageIds)
      ? data.messageIds
      : data?.MessageID
        ? [data.MessageID]
        : data?.messageId
          ? [data.messageId]
          : [];
  return raw.filter(
    (id): id is string => typeof id === 'string' && id.length > 0
  );
}

/**
 * Mapeia o status de um MESSAGES_UPDATE (Baileys) para o status interno.
 * Mapa de ack: 2/SERVER_ACK = chegou ao servidor (segue SENT → null),
 * 3/DELIVERY_ACK = entregue, 4/READ = lido, 5/PLAYED = lido (mídia),
 * 0/ERROR = erro de entrega.
 */
export function mapBaileysAckStatus(status: unknown): StatusTarget | null {
  if (status === 3 || status === 'DELIVERY_ACK' || status === 'DELIVERED') {
    return 'DELIVERED';
  }
  if (
    status === 4 ||
    status === 5 ||
    status === 'READ' ||
    status === 'PLAYED'
  ) {
    return 'READ';
  }
  if (status === 0 || status === 'ERROR') {
    return 'FAILED';
  }
  return null;
}

/**
 * Um status nunca regride: FAILED é terminal, READ não volta para
 * DELIVERED, e FAILED só pode sair de PENDING/SENT.
 */
export function shouldAdvanceStatus(
  current: string,
  next: StatusTarget
): boolean {
  if (current === 'FAILED') return false;
  if (next === 'FAILED') {
    return current === 'PENDING' || current === 'SENT';
  }
  return (STATUS_ORDER[next] ?? 0) > (STATUS_ORDER[current] ?? 0);
}
