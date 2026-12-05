import { prisma } from './prisma';
import { logger } from './logger';
import { dedupeChatMessages } from './chat-dedupe';

/**
 * Corrige a chave de conversa gerada quando um JID completo passava por
 * formatPhone() (que devolve JIDs intactos) e ganhava um segundo
 * "@s.whatsapp.net" ao ser gravado: "554196723153@s.whatsapp.net@s.whatsapp.net"
 * ou "<lid>@lid@s.whatsapp.net". Remove o sufixo duplicado e devolve o JID
 * original da conversa. JIDs legítimos passam intactos.
 */
export function normalizeChatRemoteJid(jid: string): string {
  if (jid.endsWith('@s.whatsapp.net')) {
    const local = jid.slice(0, -'@s.whatsapp.net'.length);
    if (local.includes('@')) return local;
  }
  return jid;
}

export interface ChatMessageInput {
  instanceName: string;
  remoteJid: string;
  phone?: string | null;
  pushName?: string | null;
  fromMe: boolean;
  body: string;
  messageId?: string | null;
  timestamp?: number; // epoch em segundos
}

/**
 * Registra uma mensagem de conversa no histórico local (tabela ChatMessage).
 * A tela de Conversas usa este histórico quando a Evolution não devolve os
 * chats/mensagens da instância. Nunca lança erro: falhar aqui não pode
 * derrubar o webhook nem o envio da mensagem.
 */
export async function recordChatMessage(input: ChatMessageInput): Promise<void> {
  try {
    if (!input.instanceName || !input.remoteJid) return;

    // A conversa é sempre chaveada pelo JID original: um JID que já veio
    // completo nunca pode ganhar um segundo "@s.whatsapp.net" aqui, senão
    // nasce uma conversa gêmea e a mensagem some da thread certa.
    const remoteJid = normalizeChatRemoteJid(input.remoteJid);
    // Telefone nunca é um JID: se um JID veio no lugar do telefone (envio a
    // partir da conversa aberta pelo painel), deriva do JID normalizado.
    let phone = input.phone || null;
    if (phone && phone.includes('@')) {
      phone = remoteJid.endsWith('@s.whatsapp.net') ? remoteJid.split('@')[0] : null;
    }

    const ts = input.timestamp || Math.floor(Date.now() / 1000);

    // Dedupe pelo id da mensagem (webhook pode entregar 2x; o eco do envio
    // via API chegaria com o mesmo id do registro feito no envio)
    if (input.messageId) {
      const existing = await prisma.chatMessage.findFirst({
        where: { instanceName: input.instanceName, messageId: input.messageId },
        select: { id: true },
      });
      if (existing) return;
    }

    // Dedupe por conteúdo: a Evolution Go às vezes entrega a mesma mensagem
    // 2x com ids em formatos diferentes — mesmo autor + texto + timestamp
    // é a mesma mensagem.
    const sameContent = await prisma.chatMessage.findFirst({
      where: {
        instanceName: input.instanceName,
        remoteJid,
        fromMe: input.fromMe,
        body: input.body || '',
        timestamp: ts,
      },
      select: { id: true },
    });
    if (sameContent) return;

    await prisma.chatMessage.create({
      data: {
        instanceName: input.instanceName,
        remoteJid,
        phone,
        pushName: input.pushName || null,
        fromMe: input.fromMe,
        body: input.body || '',
        messageId: input.messageId || null,
        timestamp: ts,
      },
    });
  } catch (err: any) {
    logger.error('[ChatStore] Erro ao registrar mensagem do chat', { error: err?.message });
  }
}

export interface LocalChatSummary {
  instanceName: string;
  remoteJid: string;
  phone: string | null;
  pushName: string | null;
  lastBody: string;
  lastTimestamp: number;
  lastFromMe: boolean;
}

/**
 * Resumo das conversas do histórico local (última mensagem de cada chat),
 * para mesclar com a lista de chats vinda da Evolution.
 */
export async function getLocalChatSummaries(instanceNames: string[]): Promise<LocalChatSummary[]> {
  if (instanceNames.length === 0) return [];

  const rows = await prisma.chatMessage.findMany({
    where: { instanceName: { in: instanceNames } },
    orderBy: { timestamp: 'desc' },
    take: 2000,
  });

  const byChat = new Map<string, LocalChatSummary>();
  for (const r of rows) {
    // Registros antigos gravados com o sufixo duplicado (conversa gêmea)
    // são apresentados sob o JID original, para a lista mesclar as duas.
    const remoteJid = normalizeChatRemoteJid(r.remoteJid);
    const phone = r.phone && r.phone.includes('@')
      ? (remoteJid.endsWith('@s.whatsapp.net') ? remoteJid.split('@')[0] : null)
      : r.phone;
    const key = `${r.instanceName}|${remoteJid}`;
    const existing = byChat.get(key);
    if (!existing) {
      byChat.set(key, {
        instanceName: r.instanceName,
        remoteJid,
        phone,
        pushName: r.pushName,
        lastBody: r.body,
        lastTimestamp: r.timestamp,
        lastFromMe: r.fromMe,
      });
    } else if (!existing.pushName && r.pushName) {
      existing.pushName = r.pushName;
    }
  }
  return Array.from(byChat.values());
}

/** Converte uma ChatMessage local para o formato de mensagem da Evolution. */
export function localMessageToEvolutionShape(r: {
  id: string;
  remoteJid: string;
  fromMe: boolean;
  body: string;
  messageId: string | null;
  timestamp: number;
  pushName: string | null;
}) {
  return {
    key: { id: r.messageId || r.id, fromMe: r.fromMe, remoteJid: r.remoteJid },
    message: { conversation: r.body },
    messageTimestamp: r.timestamp,
    pushName: r.pushName || undefined,
  };
}

/**
 * Nome mais recente conhecido de um contato no histórico local (pushName das
 * mensagens recebidas). A Evolution Go não devolve perfil do contato
 * (fetchProfile volta vazio), então o nome exibido vem daqui.
 */
export async function getLocalContactName(instanceName: string, phone: string): Promise<string | null> {
  try {
    const row = await prisma.chatMessage.findFirst({
      where: {
        instanceName,
        pushName: { not: null },
        OR: [{ phone }, { remoteJid: `${phone}@s.whatsapp.net` }],
      },
      orderBy: { timestamp: 'desc' },
      select: { pushName: true },
    });
    return row?.pushName || null;
  } catch {
    return null;
  }
}

/** Mensagens do histórico local de uma conversa, no formato da Evolution. */
export async function getLocalMessages(instanceName: string, remoteJid: string, limit: number = 100) {
  // Inclui a variante com o sufixo duplicado ("<jid>@s.whatsapp.net") sob a
  // qual envios manuais antigos foram gravados, para as mensagens da
  // conversa gêmea aparecerem mescladas na conversa certa.
  const jidVariants = [remoteJid];
  if (remoteJid.endsWith('@s.whatsapp.net') || remoteJid.endsWith('@lid')) {
    jidVariants.push(`${remoteJid}@s.whatsapp.net`);
  }
  const rows = await prisma.chatMessage.findMany({
    where: { instanceName, remoteJid: { in: jidVariants } },
    orderBy: { timestamp: 'desc' },
    take: limit,
  });
  // Registros antigos podem estar duplicados no banco (webhook entregou 2x
  // antes da trava por conteúdo) — a leitura já sai sem duplicados.
  return dedupeChatMessages(
    rows.map((r) => localMessageToEvolutionShape({ ...r, remoteJid: normalizeChatRemoteJid(r.remoteJid) }))
  );
}
