import fs from 'fs';
import path from 'path';
import { evolutionApi } from './evolution';
import { logger } from './logger';

export type ChatMediaKind =
  'image' | 'audio' | 'video' | 'sticker' | 'document';

export interface ExtractedMediaMeta {
  mediaType: ChatMediaKind;
  mimeType: string;
  caption?: string;
  fileName?: string;
  seconds?: number;
  base64?: string;
}

export interface PersistedChatMedia {
  mediaUrl: string;
  mediaType: ChatMediaKind;
  mimeType: string;
  fileName?: string;
  caption?: string;
  seconds?: number;
  base64: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'audio/ogg': '.ogg',
  'audio/opus': '.ogg',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/mp4': '.m4a',
  'audio/aac': '.aac',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/webm': '.webm',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/3gpp': '.3gp',
  'video/quicktime': '.mov',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
};

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.webm': 'audio/webm',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.3gp': 'video/3gpp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
};

const DEFAULT_MIME_BY_KIND: Record<ChatMediaKind, string> = {
  image: 'image/jpeg',
  audio: 'audio/ogg',
  video: 'video/mp4',
  sticker: 'image/webp',
  document: 'application/octet-stream',
};

type UnknownRecord = Record<string, unknown>;

function asRecord(val: unknown): UnknownRecord | null {
  return val && typeof val === 'object' ? (val as UnknownRecord) : null;
}

function asNonEmptyString(val: unknown): string | undefined {
  return typeof val === 'string' && val.trim().length > 0
    ? val.trim()
    : undefined;
}

export function unwrapMessageContainer(rawMsg: unknown): UnknownRecord | null {
  let obj = asRecord(rawMsg);
  if (!obj) return null;
  const viewOnceKeys = [
    'viewOnceMessage',
    'viewOnceMessageV2',
    'viewOnceMessageV2Extension',
    'documentWithCaptionMessage',
  ];
  for (const key of viewOnceKeys) {
    const wrapped = asRecord(obj[key]);
    const inner = asRecord(wrapped?.message);
    if (inner) {
      obj = inner;
      break;
    }
  }
  return obj;
}

function stripDataUrlPrefix(raw: string): {
  base64: string;
  dataUrlMime?: string;
} {
  const match = raw.match(/^data:([^;]+);base64,(.+)$/i);
  if (match) {
    return {
      dataUrlMime: match[1].split(';')[0].trim().toLowerCase(),
      base64: match[2].replace(/\s+/g, ''),
    };
  }
  return { base64: raw.replace(/\s+/g, '') };
}

function normalizeMimeType(
  rawMime: string | undefined,
  kind: ChatMediaKind
): string {
  if (!rawMime) return DEFAULT_MIME_BY_KIND[kind];
  const base = rawMime.split(';')[0].trim().toLowerCase();
  return base || DEFAULT_MIME_BY_KIND[kind];
}

function resolveMediaKindAndNode(msgObj: UnknownRecord): {
  mediaType: ChatMediaKind;
  node: UnknownRecord;
} | null {
  const candidates: Array<[string, ChatMediaKind]> = [
    ['imageMessage', 'image'],
    ['audioMessage', 'audio'],
    ['videoMessage', 'video'],
    ['stickerMessage', 'sticker'],
    ['documentMessage', 'document'],
  ];
  for (const [key, mediaType] of candidates) {
    const node = asRecord(msgObj[key]);
    if (node) return { mediaType, node };
  }
  return null;
}

function pickFirstBase64(candidates: unknown[]): string | undefined {
  for (const c of candidates) {
    const str = asNonEmptyString(c);
    if (str) return str;
  }
  return undefined;
}

export function extractInboundMediaMeta(params: {
  msg: unknown;
  messageData?: unknown;
  data?: unknown;
}): ExtractedMediaMeta | null {
  const rawMsgObj = asRecord(params.msg);
  const msgObj = unwrapMessageContainer(params.msg);
  if (!msgObj) return null;

  const detected = resolveMediaKindAndNode(msgObj);
  if (!detected) return null;

  const { mediaType, node } = detected;
  const msgDataObj = asRecord(params.messageData);
  const dataObj = asRecord(params.data);

  const rawBase64 = pickFirstBase64([
    node.base64,
    msgObj.base64,
    rawMsgObj?.base64,
    msgDataObj?.base64,
    dataObj?.base64,
  ]);
  const parsed = rawBase64 ? stripDataUrlPrefix(rawBase64) : undefined;
  const rawMime =
    asNonEmptyString(node.mimetype) ||
    asNonEmptyString(node.mimeType) ||
    parsed?.dataUrlMime;
  const mimeType = normalizeMimeType(rawMime, mediaType);
  const caption = asNonEmptyString(node.caption);
  const fileName =
    asNonEmptyString(node.fileName) || asNonEmptyString(node.title);
  const rawSeconds = Number(node.seconds);
  const seconds =
    Number.isFinite(rawSeconds) && rawSeconds > 0 ? rawSeconds : undefined;

  return {
    mediaType,
    mimeType,
    caption,
    fileName,
    seconds,
    base64: parsed?.base64,
  };
}

function resolveFileExtension(
  mimeType: string,
  fileName: string | undefined,
  mediaType: ChatMediaKind
): string {
  const baseMime = mimeType.split(';')[0].trim().toLowerCase();
  if (MIME_TO_EXT[baseMime]) return MIME_TO_EXT[baseMime];
  if (fileName) {
    const ext = path.extname(fileName).toLowerCase();
    if (ext && /^\.[a-z0-9]{2,5}$/.test(ext)) return ext;
  }
  const fallbackExt: Record<ChatMediaKind, string> = {
    image: '.jpg',
    audio: '.ogg',
    video: '.mp4',
    sticker: '.webp',
    document: '.bin',
  };
  return fallbackExt[mediaType];
}

function buildSafeChatMediaFilename(
  messageId: string | undefined,
  ext: string
): string {
  const safeId = messageId?.replace(/[^a-zA-Z0-9_-]/g, '');
  if (safeId && safeId.length >= 6) {
    return `chat_${safeId}${ext}`;
  }
  const rand = Math.random().toString(36).slice(2, 9);
  return `chat_${Date.now()}_${rand}${ext}`;
}

export function saveBase64MediaToUploads(params: {
  base64: string;
  mimeType: string;
  mediaType: ChatMediaKind;
  fileName?: string;
  messageId?: string;
}): string {
  const { base64, mimeType, mediaType, fileName, messageId } = params;
  const ext = resolveFileExtension(mimeType, fileName, mediaType);
  const uploadName = buildSafeChatMediaFilename(messageId, ext);
  const uploadDir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  const targetPath = path.join(uploadDir, uploadName);
  if (!fs.existsSync(targetPath)) {
    const buffer = Buffer.from(base64, 'base64');
    fs.writeFileSync(targetPath, buffer);
  }
  return `/api/uploads/${uploadName}`;
}

export async function persistInboundMedia(params: {
  instanceName: string;
  messageId?: string;
  remoteJid: string;
  isFromMe: boolean;
  msg: unknown;
  messageData?: unknown;
  data?: unknown;
}): Promise<PersistedChatMedia | null> {
  const meta = extractInboundMediaMeta({
    msg: params.msg,
    messageData: params.messageData,
    data: params.data,
  });
  if (!meta) return null;

  let base64 = meta.base64;
  let mimeType = meta.mimeType;

  if (!base64 && params.messageId && params.instanceName) {
    try {
      const fetched = await evolutionApi.getBase64Media(params.instanceName, {
        id: params.messageId,
        fromMe: params.isFromMe,
        remoteJid: params.remoteJid,
      });
      if (fetched?.base64) {
        const parsed = stripDataUrlPrefix(fetched.base64);
        base64 = parsed.base64;
        if (fetched.mimetype) {
          mimeType = normalizeMimeType(fetched.mimetype, meta.mediaType);
        }
      }
    } catch (err: unknown) {
      logger.warn('[ChatMedia] Falha no fallback getBase64Media', {
        messageId: params.messageId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (!base64) return null;

  const mediaUrl = saveBase64MediaToUploads({
    base64,
    mimeType,
    mediaType: meta.mediaType,
    fileName: meta.fileName,
    messageId: params.messageId,
  });

  return {
    mediaUrl,
    mediaType: meta.mediaType,
    mimeType,
    fileName: meta.fileName,
    caption: meta.caption,
    seconds: meta.seconds,
    base64,
  };
}

export function loadUploadMediaAsBase64(
  mediaUrl: string,
  fallbackMimeType?: string | null,
  maxBytes = 10 * 1024 * 1024
): { base64: string; mimeType: string; fileName: string } | null {
  try {
    const cleanUrl = mediaUrl.split('?')[0];
    const marker = '/api/uploads/';
    const idx = cleanUrl.indexOf(marker);
    if (idx === -1) return null;

    const fileName = path.basename(cleanUrl.slice(idx + marker.length));
    if (!fileName) return null;

    const filePath = path.join(process.cwd(), 'public', 'uploads', fileName);
    if (!fs.existsSync(filePath)) return null;

    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size === 0 || stat.size > maxBytes) {
      return null;
    }

    const ext = path.extname(fileName).toLowerCase();
    const mimeType =
      fallbackMimeType?.split(';')[0].trim().toLowerCase() ||
      EXT_TO_MIME[ext] ||
      'application/octet-stream';
    const base64 = fs.readFileSync(filePath).toString('base64');
    return { base64, mimeType, fileName };
  } catch {
    return null;
  }
}
