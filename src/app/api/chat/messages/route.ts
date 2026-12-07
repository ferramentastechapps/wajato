import { NextResponse } from 'next/server';
import { ChatMessageLike, dedupeChatMessages } from '@/lib/chat-dedupe';
import { getLocalMessages } from '@/lib/chat-store';
import { evolutionApi } from '@/lib/evolution';
import type { EvolutionMessageRecord } from '@/lib/evolution/types';
import { lidResolver } from '@/lib/lid-resolver';
import { logger } from '@/lib/logger';
import { findConnectedInstanceNames } from '@/lib/repositories/chat-repository';

type MessageRecord = EvolutionMessageRecord & ChatMessageLike;

function messageTextOf(m: MessageRecord): string {
  return (
    m?.message?.conversation ||
    m?.message?.extendedTextMessage?.text ||
    m?.text ||
    ''
  );
}

function mergeLocalMessages(
  evolutionMessages: MessageRecord[],
  localMessages: MessageRecord[],
  limit: number
) {
  const evoIds = new Set(
    evolutionMessages.map((m) => m.key?.id).filter(Boolean)
  );

  const extras = localMessages.filter((local) => {
    const id = local.key?.id;
    if (id && evoIds.has(id)) return false;

    const localText = messageTextOf(local);
    const localTs = Number(local.messageTimestamp || 0);
    return !evolutionMessages.some((evo) => {
      if (Boolean(evo.key?.fromMe) !== Boolean(local.key?.fromMe)) return false;
      if (messageTextOf(evo) !== localText) return false;
      return Math.abs(Number(evo.messageTimestamp || 0) - localTs) <= 300;
    });
  });

  const merged = [...evolutionMessages, ...extras].sort(
    (a, b) => Number(b.messageTimestamp || 0) - Number(a.messageTimestamp || 0)
  );
  return dedupeChatMessages(merged).slice(0, limit);
}

function learnSingleLidMapping(remoteJid: string, altJid: string): void {
  if (remoteJid.endsWith('@s.whatsapp.net') && altJid.includes('@lid')) {
    lidResolver.addMapping(altJid, remoteJid);
  } else if (remoteJid.includes('@lid') && altJid.endsWith('@s.whatsapp.net')) {
    lidResolver.addMapping(remoteJid, altJid);
  }
}

function learnLidMappingsFromMessages(
  remoteJid: string,
  messages: MessageRecord[]
): void {
  try {
    const sample = Array.isArray(messages) ? messages.slice(0, 50) : [];
    for (const m of sample) {
      const altJid = m?.key?.remoteJidAlt || m?.key?.participantAlt;
      if (altJid) learnSingleLidMapping(remoteJid, String(altJid));
    }
  } catch {
    // ignore invalid mapping entries
  }
}

function resolveAlternateJid(remoteJid: string): string | null {
  if (remoteJid.endsWith('@s.whatsapp.net')) {
    return lidResolver.getLid(remoteJid.split('@')[0]) || null;
  }
  if (remoteJid.endsWith('@lid')) {
    const phone = lidResolver.getPhone(remoteJid);
    return phone ? `${phone}@s.whatsapp.net` : null;
  }
  return null;
}

async function fetchAlternateEvolutionMessages(
  instanceName: string,
  otherJid: string,
  primaryMessages: MessageRecord[],
  limit: number
): Promise<MessageRecord[]> {
  try {
    const otherMessages = (await evolutionApi.findMessages(
      instanceName,
      otherJid,
      limit
    )) as MessageRecord[];
    if (!Array.isArray(otherMessages) || otherMessages.length === 0) {
      return primaryMessages;
    }

    const unique = new Map<string, MessageRecord>();
    for (const msg of [...primaryMessages, ...otherMessages]) {
      const id = msg.key?.id;
      if (!id) continue;
      const existing = unique.get(id);
      if (!existing || (msg.messageTimestamp && !existing.messageTimestamp)) {
        unique.set(id, msg);
      }
    }

    return Array.from(unique.values())
      .sort(
        (a, b) =>
          Number(b.messageTimestamp || 0) - Number(a.messageTimestamp || 0)
      )
      .slice(0, limit);
  } catch (err: unknown) {
    logger.error(
      `[Fetch Unified Messages] Erro ao buscar JID secundário ${otherJid}`,
      { message: err instanceof Error ? err.message : String(err) }
    );
    return primaryMessages;
  }
}

async function fetchUnifiedMessages(
  instanceName: string,
  remoteJid: string,
  limit = 100
): Promise<MessageRecord[]> {
  const messages = (await evolutionApi.findMessages(
    instanceName,
    remoteJid,
    limit
  )) as MessageRecord[];

  learnLidMappingsFromMessages(remoteJid, messages);

  const otherJid = resolveAlternateJid(remoteJid);
  const evolutionMessages = otherJid
    ? await fetchAlternateEvolutionMessages(
        instanceName,
        otherJid,
        messages,
        limit
      )
    : messages;

  try {
    const localMessages = (await getLocalMessages(
      instanceName,
      remoteJid,
      limit
    )) as unknown as MessageRecord[];
    const otherLocal = otherJid
      ? ((await getLocalMessages(instanceName, otherJid, limit).catch(
          () => []
        )) as unknown as MessageRecord[])
      : [];
    const allLocal = [...localMessages, ...otherLocal];
    if (allLocal.length > 0) {
      return mergeLocalMessages(evolutionMessages, allLocal, limit);
    }
  } catch (err: unknown) {
    logger.error('[Fetch Unified Messages] Erro ao buscar histórico local', {
      message: err instanceof Error ? err.message : String(err),
    });
  }

  return evolutionMessages;
}

async function fetchMessagesAcrossAllInstances(remoteJid: string) {
  const names = await findConnectedInstanceNames();
  if (names.length === 0) return [];

  const results = await Promise.all(
    names.map((name) =>
      fetchUnifiedMessages(name, remoteJid, 50).catch(() => [])
    )
  );
  const unique = new Map<string, MessageRecord>();
  for (const msg of results.flat()) {
    const id = msg.key?.id;
    if (id && !unique.has(id)) {
      unique.set(id, msg);
    }
  }

  return Array.from(unique.values())
    .sort(
      (a, b) =>
        Number(b.messageTimestamp || 0) - Number(a.messageTimestamp || 0)
    )
    .slice(0, 100);
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const instanceName = searchParams.get('instanceName');
    const remoteJid = searchParams.get('remoteJid');

    if (!remoteJid) {
      return NextResponse.json(
        { error: 'Parâmetro remoteJid é obrigatório' },
        { status: 400 }
      );
    }

    const messages =
      !instanceName || instanceName === 'all'
        ? await fetchMessagesAcrossAllInstances(remoteJid)
        : await fetchUnifiedMessages(instanceName, remoteJid, 100);

    return NextResponse.json(messages);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
