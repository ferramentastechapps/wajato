import { loadUploadMediaAsBase64 } from '../chat-media';
import { prisma } from '../prisma';
import { getPhoneCandidates } from '../repositories/subscription-repository';
import { transcribeAudioBase64 } from './audio-transcription';
import { extractPdfTextFromBase64 } from './pdf-text';
import type { ChatbotMediaAttachment } from './types';

export interface AiImagePart {
  mimeType: string;
  base64: string;
  source: 'current' | 'history';
  caption?: string;
}

function resolveAttachmentBase64(
  att: ChatbotMediaAttachment
): { base64: string; mimeType: string } | null {
  if (att.base64) {
    return { base64: att.base64, mimeType: att.mimeType };
  }
  if (att.mediaUrl) {
    const loaded = loadUploadMediaAsBase64(att.mediaUrl, att.mimeType);
    if (loaded) {
      return { base64: loaded.base64, mimeType: loaded.mimeType };
    }
  }
  return null;
}

export async function transcribeInboundAudio(params: {
  attachment: ChatbotMediaAttachment;
  aiApiKey?: string;
}): Promise<string | null> {
  const resolved = resolveAttachmentBase64(params.attachment);
  if (!resolved) return null;
  return transcribeAudioBase64({
    base64: resolved.base64,
    mimeType: resolved.mimeType,
    aiApiKey: params.aiApiKey,
  });
}

function formatFallbackMediaLabel(att: ChatbotMediaAttachment): string | null {
  if (att.mediaType === 'image') {
    return att.caption
      ? `[Imagem]: ${att.caption}`
      : '[Cliente enviou uma imagem]';
  }
  if (att.mediaType === 'sticker') return '[Cliente enviou uma figurinha]';
  if (att.mediaType === 'video') {
    return att.caption
      ? `[Vídeo]: ${att.caption}`
      : '[Cliente enviou um vídeo]';
  }
  if (att.mediaType === 'document') {
    return att.fileName
      ? `[Cliente enviou o documento: ${att.fileName}]`
      : '[Cliente enviou um documento]';
  }
  return null;
}

function isPdfAttachment(att: ChatbotMediaAttachment): boolean {
  return (
    att.mediaType === 'document' &&
    (att.mimeType === 'application/pdf' ||
      Boolean(att.fileName?.toLowerCase().endsWith('.pdf')))
  );
}

function buildPdfContextLabel(att: ChatbotMediaAttachment): string {
  const resolved = resolveAttachmentBase64(att);
  const pdfText = resolved ? extractPdfTextFromBase64(resolved.base64) : null;
  if (pdfText) {
    const docTitle = att.fileName ? ` "${att.fileName}"` : '';
    return `[Documento PDF${docTitle} — texto extraído]:\n${pdfText}`;
  }
  return att.fileName
    ? `[Cliente enviou o documento PDF: ${att.fileName}, mas não foi possível extrair o texto]`
    : '[Cliente enviou um documento PDF, mas não foi possível extrair o texto]';
}

export async function enrichInboundTextWithMedia(params: {
  text: string;
  mediaAttachments?: ChatbotMediaAttachment[];
  aiApiKey?: string;
}): Promise<{ text: string; unparsedAudioCount: number }> {
  const { text, mediaAttachments, aiApiKey } = params;
  if (!mediaAttachments || mediaAttachments.length === 0) {
    return { text, unparsedAudioCount: 0 };
  }

  const parts: string[] = [];
  const hasText = text.trim().length > 0;
  if (hasText) parts.push(text.trim());

  let unparsedAudioCount = 0;
  for (const att of mediaAttachments) {
    if (att.mediaType === 'audio') {
      const transcript = await transcribeInboundAudio({
        attachment: att,
        aiApiKey,
      });
      if (transcript) {
        parts.push(`[Áudio do cliente transcrito]: "${transcript}"`);
      } else {
        unparsedAudioCount += 1;
        const durLabel = att.seconds ? ` (${att.seconds}s)` : '';
        parts.push(`[Áudio recebido do cliente${durLabel}]`);
      }
      continue;
    }
    if (isPdfAttachment(att)) {
      parts.push(buildPdfContextLabel(att));
      continue;
    }
    if (!hasText) {
      const label = formatFallbackMediaLabel(att);
      if (label) parts.push(label);
    }
  }

  return { text: parts.join('\n'), unparsedAudioCount };
}

function collectCurrentTurnImages(
  mediaAttachments: ChatbotMediaAttachment[] | undefined,
  seenUrls: Set<string>
): AiImagePart[] {
  const images: AiImagePart[] = [];
  for (const att of mediaAttachments || []) {
    if (att.mediaType !== 'image' && att.mediaType !== 'sticker') continue;
    const resolved = resolveAttachmentBase64(att);
    if (!resolved) continue;
    if (att.mediaUrl) seenUrls.add(att.mediaUrl);
    images.push({
      mimeType: resolved.mimeType,
      base64: resolved.base64,
      source: 'current',
      caption: att.caption,
    });
  }
  return images;
}

export async function collectAiImageParts(params: {
  instanceName: string;
  phone: string;
  mediaAttachments?: ChatbotMediaAttachment[];
}): Promise<AiImagePart[]> {
  const seenUrls = new Set<string>();
  const images = collectCurrentTurnImages(params.mediaAttachments, seenUrls);
  const maxTotalImages = 3;
  if (images.length >= maxTotalImages) {
    return images.slice(0, maxTotalImages);
  }

  try {
    const cleanPhone = params.phone.replace(/\D/g, '');
    const phoneCandidates = getPhoneCandidates(cleanPhone);
    const phones = phoneCandidates.length > 0 ? phoneCandidates : [cleanPhone];
    const thirtyMinutesAgo = Math.floor(Date.now() / 1000) - 30 * 60;
    const recentRows = await prisma.chatMessage.findMany({
      where: {
        instanceName: params.instanceName,
        fromMe: false,
        mediaType: 'image',
        mediaUrl: { not: null },
        timestamp: { gte: thirtyMinutesAgo },
        OR: [
          { phone: { in: phones } },
          ...phones.map((p) => ({ remoteJid: `${p}@s.whatsapp.net` })),
        ],
      },
      orderBy: { timestamp: 'desc' },
      take: 4,
      select: { mediaUrl: true, mimeType: true, body: true },
    });

    for (const row of recentRows) {
      if (images.length >= maxTotalImages) break;
      if (!row.mediaUrl || seenUrls.has(row.mediaUrl)) continue;
      const loaded = loadUploadMediaAsBase64(row.mediaUrl, row.mimeType);
      if (!loaded) continue;
      seenUrls.add(row.mediaUrl);
      images.push({
        mimeType: loaded.mimeType,
        base64: loaded.base64,
        source: 'history',
        caption: row.body && row.body !== '[Imagem]' ? row.body : undefined,
      });
    }
  } catch {
    // ignore history lookup errors (e.g. unit tests with mocked prisma)
  }

  return images;
}
