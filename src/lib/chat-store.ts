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
  mediaUrl?: string | null;
  mediaType?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  messageId?: string | null;
  timestamp?: number; // epoch em segundos
}

function resolvePhoneFromJid(
  rawPhone: string | null | undefined,
  remoteJid: string
): string | null {
  let phone = rawPhone || null;
  if (phone && phone.includes('@')) {
    phone = remoteJid.endsWith('@s.whatsapp.net')
      ? remoteJid.split('@')[0]
      : null;
  }
  return phone;
}

async function isDuplicateChatMessage(
  instanceName: string,
  remoteJid: string,
  input: ChatMessageInput,
  ts: number
): Promise<boolean> {
  if (input.messageId) {
    const existing = await prisma.chatMessage.findFirst({
      where: { instanceName, messageId: input.messageId },
      select: { id: true },
    });
    if (existing) return true;
  }

  const sameContent = await prisma.chatMessage.findFirst({
    where: {
      instanceName,
      remoteJid,
      fromMe: input.fromMe,
      body: input.body || '',
      timestamp: ts,
    },
    select: { id: true },
  });
  return Boolean(sameContent);
}

/**
 * Registra uma mensagem de conversa no histórico local (tabela ChatMessage).
 * A tela de Conversas usa este histórico quando a Evolution não devolve os
 * chats/mensagens da instância. Nunca lança erro: falhar aqui não pode
 * derrubar o webhook nem o envio da mensagem.
 */
export async function recordChatMessage(
  input: ChatMessageInput
): Promise<void> {
  try {
    if (!input.instanceName || !input.remoteJid) return;

    const remoteJid = normalizeChatRemoteJid(input.remoteJid);
    const phone = resolvePhoneFromJid(input.phone, remoteJid);
    const ts = input.timestamp || Math.floor(Date.now() / 1000);

    if (
      await isDuplicateChatMessage(input.instanceName, remoteJid, input, ts)
    ) {
      return;
    }

    await prisma.chatMessage.create({
      data: {
        instanceName: input.instanceName,
        remoteJid,
        phone,
        pushName: input.pushName || null,
        fromMe: input.fromMe,
        body: input.body || '',
        mediaUrl: input.mediaUrl || null,
        mediaType: input.mediaType || null,
        mimeType: input.mimeType || null,
        fileName: input.fileName || null,
        messageId: input.messageId || null,
        timestamp: ts,
      },
    });
  } catch (err: unknown) {
    logger.error('[ChatStore] Erro ao registrar mensagem do chat', {
      error: err instanceof Error ? err.message : undefined,
    });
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
export async function getLocalChatSummaries(
  instanceNames: string[]
): Promise<LocalChatSummary[]> {
  if (instanceNames.length === 0) return [];

  // Sem corte por nº de mensagens: campanha dispara milhares e o corte
  // de 2000 empurrava conversas respondidas pra fora da lista.
  // distinct traz a última mensagem de cada conversa.
  const rows = await prisma.chatMessage.findMany({
    where: { instanceName: { in: instanceNames } },
    orderBy: [{ instanceName: 'asc' }, { remoteJid: 'asc' }, { timestamp: 'desc' }],
    distinct: ['instanceName', 'remoteJid'],
  });

  const byChat = new Map<string, LocalChatSummary>();
  for (const r of rows) {
    // Registros antigos gravados com o sufixo duplicado (conversa gêmea)
    // são apresentados sob o JID original, para a lista mesclar as duas.
    const remoteJid = normalizeChatRemoteJid(r.remoteJid);
    const phone =
      r.phone && r.phone.includes('@')
        ? remoteJid.endsWith('@s.whatsapp.net')
          ? remoteJid.split('@')[0]
          : null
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

const PLACEHOLDER_BODIES = new Set([
  '[Imagem]',
  '[Vídeo]',
  '[Áudio]',
  '[Figurinha]',
  '[Documento]',
  '[Mídia]',
]);

function buildLocalMessageContent(r: {
  body: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
}) {
  if (!r.mediaType || !r.mediaUrl) {
    return { conversation: r.body };
  }
  const caption =
    r.body && !PLACEHOLDER_BODIES.has(r.body.trim()) ? r.body : undefined;
  switch (r.mediaType) {
    case 'image':
      return {
        imageMessage: {
          caption,
          mimetype: r.mimeType || 'image/jpeg',
        },
      };
    case 'video':
      return {
        videoMessage: {
          caption,
          mimetype: r.mimeType || 'video/mp4',
        },
      };
    case 'audio':
      return {
        audioMessage: {
          mimetype: r.mimeType || 'audio/ogg',
        },
      };
    case 'sticker':
      return {
        stickerMessage: {
          mimetype: r.mimeType || 'image/webp',
        },
      };
    case 'document':
      return {
        documentMessage: {
          title: r.fileName || undefined,
          fileName: r.fileName || 'Documento',
          mimetype: r.mimeType || 'application/octet-stream',
        },
      };
    default:
      return { conversation: r.body };
  }
}

/** Converte uma ChatMessage local para o formato de mensagem da Evolution. */
export function localMessageToEvolutionShape(r: {
  id: string;
  remoteJid: string;
  fromMe: boolean;
  body: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  messageId: string | null;
  timestamp: number;
  pushName: string | null;
}) {
  const audioTranscript =
    r.mediaType === 'audio' && r.body && !PLACEHOLDER_BODIES.has(r.body.trim())
      ? r.body
      : undefined;
  return {
    key: { id: r.messageId || r.id, fromMe: r.fromMe, remoteJid: r.remoteJid },
    message: buildLocalMessageContent(r),
    ...(r.mediaUrl ? { mediaUrl: r.mediaUrl } : {}),
    ...(audioTranscript ? { text: audioTranscript } : {}),
    messageTimestamp: r.timestamp,
    pushName: r.pushName || undefined,
  };
}

/**
 * Nome mais recente conhecido de um contato no histórico local (pushName das
 * mensagens recebidas). A Evolution Go não devolve perfil do contato
 * (fetchProfile volta vazio), então o nome exibido vem daqui.
 */
export async function getLocalContactName(
  instanceName: string,
  phone: string
): Promise<string | null> {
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
export async function getLocalMessages(
  instanceName: string,
  remoteJid: string,
  limit: number = 100
) {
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
    rows.map((r) =>
      localMessageToEvolutionShape({
        ...r,
        remoteJid: normalizeChatRemoteJid(r.remoteJid),
      })
    )
  );
}
