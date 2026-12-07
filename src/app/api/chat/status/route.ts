import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  createWhatsAppStatusRecord,
  findContactNamesByPhones,
  findInstanceByNameForStatus,
  listRecentStatusesByInstance,
} from '@/lib/repositories/chat-repository';

interface GroupedStatusFeed {
  senderJid: string;
  senderName: string;
  profilePicUrl: string | null;
  statuses: Array<{
    id: string;
    mediaType: string;
    content: string | null;
    mediaUrl: string | null;
    createdAt: Date;
  }>;
}

const IMAGE_MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

const VIDEO_MIME_EXT: Record<string, string> = {
  'video/webm': 'webm',
  'video/ogg': 'ogg',
};

function resolveExtension(mimeType: string, type: 'image' | 'video'): string {
  if (type === 'image') return IMAGE_MIME_EXT[mimeType] || 'jpg';
  return VIDEO_MIME_EXT[mimeType] || 'mp4';
}

async function saveBase64File(
  base64Data: string,
  type: 'image' | 'video'
): Promise<string> {
  const matches = base64Data.match(/^data:([A-Za-z-+/]+);base64,(.+)$/);
  if (!matches || matches.length !== 3) {
    throw new Error('Formato base64 inválido');
  }

  const fileBuffer = Buffer.from(matches[2], 'base64');
  const extension = resolveExtension(matches[1], type);
  const filename = `status_${Date.now()}_${Math.floor(Math.random() * 10000)}.${extension}`;

  const publicUploadsDir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(publicUploadsDir)) {
    fs.mkdirSync(publicUploadsDir, { recursive: true });
  }

  fs.writeFileSync(path.join(publicUploadsDir, filename), fileBuffer);
  const appUrl = process.env.APP_URL || 'http://localhost:3000';
  return `${appUrl}/api/uploads/${filename}`;
}

function resolveFriendlyStatusError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('Contacts not found')) {
    return 'Nenhum contato ou conversa ativa foi encontrado nesta instância do WhatsApp. Para publicar um status, o chip precisa ter pelo menos uma conversa iniciada ou contato sincronizado.';
  }
  if (msg.includes('Failed to fetch stream')) {
    return 'Não foi possível baixar o arquivo de mídia enviado. Tente novamente.';
  }
  return `Erro da Evolution API: ${msg}`;
}

function buildContactNameMap(
  statuses: Awaited<ReturnType<typeof listRecentStatusesByInstance>>
): Promise<Map<string, string>> {
  const phones = Array.from(
    new Set(statuses.map((s) => s.senderJid.split('@')[0]))
  );
  const normalizedPhones = [
    ...phones,
    ...phones.map((p) => (p.startsWith('55') ? p.slice(2) : `55${p}`)),
  ];
  return findContactNamesByPhones(normalizedPhones).then((dbContacts) => {
    const map = new Map<string, string>();
    for (const c of dbContacts) {
      if (c.name) map.set(c.phone, c.name);
    }
    return map;
  });
}

function groupStatusesBySender(
  statuses: Awaited<ReturnType<typeof listRecentStatusesByInstance>>,
  contactMap: Map<string, string>
): GroupedStatusFeed[] {
  const grouped = new Map<string, GroupedStatusFeed>();
  for (const s of statuses) {
    const jid = s.senderJid;
    const phone = jid.split('@')[0];
    const altPhone = phone.startsWith('55') ? phone.slice(2) : `55${phone}`;
    const name =
      contactMap.get(phone) ||
      contactMap.get(altPhone) ||
      s.senderName ||
      `+${phone}`;

    if (!grouped.has(jid)) {
      grouped.set(jid, {
        senderJid: jid,
        senderName: name,
        profilePicUrl: null,
        statuses: [],
      });
    }

    grouped.get(jid)?.statuses.push({
      id: s.id,
      mediaType: s.mediaType,
      content: s.content,
      mediaUrl: s.mediaUrl,
      createdAt: s.createdAt,
    });
  }

  return Array.from(grouped.values()).sort((a, b) => {
    const latestA = new Date(
      a.statuses[a.statuses.length - 1].createdAt
    ).getTime();
    const latestB = new Date(
      b.statuses[b.statuses.length - 1].createdAt
    ).getTime();
    return latestB - latestA;
  });
}

// ── GET: Listar Statuses dos contatos das últimas 24h ─────────────────────
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const instanceName = searchParams.get('instanceName');

    if (!instanceName) {
      return NextResponse.json(
        { error: 'Parâmetro instanceName é obrigatório' },
        { status: 400 }
      );
    }

    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const statuses = await listRecentStatusesByInstance(
      instanceName,
      yesterday
    );
    if (statuses.length === 0) {
      return NextResponse.json([]);
    }

    const contactMap = await buildContactNameMap(statuses);
    return NextResponse.json(groupStatusesBySender(statuses, contactMap));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Erro ao buscar status', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function resolveStatusMediaUrl(
  mediaUrl: string | undefined,
  type: 'text' | 'image' | 'video'
): Promise<{ url: string | undefined } | { error: NextResponse }> {
  if (!mediaUrl || !mediaUrl.startsWith('data:') || type === 'text') {
    return { url: mediaUrl };
  }
  try {
    return { url: await saveBase64File(mediaUrl, type) };
  } catch (err: unknown) {
    logger.error('Erro ao salvar arquivo base64', {
      message: err instanceof Error ? err.message : String(err),
    });
    return {
      error: NextResponse.json(
        { error: 'Erro ao salvar o arquivo enviado.' },
        { status: 500 }
      ),
    };
  }
}

async function publishAndRecordStatus(params: {
  instanceName: string;
  type: 'text' | 'image' | 'video';
  content: string;
  mediaUrl?: string;
}): Promise<NextResponse> {
  const { instanceName, type, content, mediaUrl } = params;
  const resolvedMedia = await resolveStatusMediaUrl(mediaUrl, type);
  if ('error' in resolvedMedia) return resolvedMedia.error;

  try {
    await evolutionApi.sendStatusUpdate(
      instanceName,
      content,
      type,
      undefined,
      resolvedMedia.url
    );
  } catch (err: unknown) {
    logger.error('Erro na rota de status', {
      message: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: resolveFriendlyStatusError(err) },
      { status: 400 }
    );
  }

  const dbInst = await findInstanceByNameForStatus(instanceName);
  const myJid = dbInst?.phone
    ? `${dbInst.phone}@s.whatsapp.net`
    : 'me@s.whatsapp.net';
  const myName = dbInst?.profileName || dbInst?.name || 'Eu';

  await createWhatsAppStatusRecord({
    instanceName,
    senderJid: myJid,
    senderName: `${myName} (Você)`,
    mediaType: type,
    content,
    mediaUrl: resolvedMedia.url || null,
  });

  return NextResponse.json({
    success: true,
    message: 'Status postado com sucesso!',
  });
}

// ── POST: Postar nova atualização de Status ──────────────────────────────
export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { instanceName, type, content, mediaUrl } = await req.json();
    if (!instanceName || !type || !content) {
      return NextResponse.json(
        {
          error: 'Campos obrigatórios ausentes (instanceName, type, content)',
        },
        { status: 400 }
      );
    }

    if (type !== 'text' && type !== 'image' && type !== 'video') {
      return NextResponse.json(
        { error: 'Tipo inválido. Deve ser "text", "image" ou "video"' },
        { status: 400 }
      );
    }

    return await publishAndRecordStatus({
      instanceName,
      type,
      content,
      mediaUrl,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Erro ao postar status', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
