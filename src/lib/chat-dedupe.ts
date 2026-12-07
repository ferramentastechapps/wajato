// Remove mensagens duplicadas de uma lista no formato Evolution
// ({ key: { id, fromMe }, message: { conversation }, messageTimestamp }).
//
// A mesma mensagem pode chegar 2x ao painel: o webhook da Evolution Go
// entrega a mesma mensagem recebida mais de uma vez (o histórico local
// grava as duas) e a consulta mescla histórico local + Evolution.
// Critérios, mantendo a 1ª ocorrência:
//  1. mesmo key.id;
//  2. mesmo autor (fromMe) + mesmo texto + mesmo timestamp (cópia sem id
//     confiável, ex.: registro local com id interno diferente do da Evolution).

export interface ChatMessageLike {
  key?: { id?: string | null; fromMe?: boolean | null } | null;
  message?: {
    conversation?: string | null;
    extendedTextMessage?: { text?: string | null } | null;
  } | null;
  text?: string | null;
  messageTimestamp?: number | string | null;
}

export function chatMessageText(m: ChatMessageLike): string {
  return (
    m?.message?.conversation ||
    m?.message?.extendedTextMessage?.text ||
    m?.text ||
    ''
  );
}

export function dedupeChatMessages<T extends ChatMessageLike>(
  messages: T[]
): T[] {
  const seenIds = new Set<string>();
  const seenContent = new Set<string>();
  const out: T[] = [];

  for (const m of messages) {
    const id = m?.key?.id;
    const contentKey = `${!!m?.key?.fromMe}|${chatMessageText(m)}|${Number(m?.messageTimestamp || 0)}`;

    if (id && seenIds.has(id)) continue;
    if (seenContent.has(contentKey)) continue;

    if (id) seenIds.add(id);
    seenContent.add(contentKey);
    out.push(m);
  }

  return out;
}
