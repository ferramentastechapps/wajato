import crypto from 'crypto';
import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { logger } from './logger';
import { resolvePublicMediaUrl } from './evolution/client';

const FFMPEG_TIMEOUT_MS = 15_000;
const FFMPEG_MAX_BUFFER = 20 * 1024 * 1024;
const WEBP_TO_JPEG_ARGS = [
  '-y',
  '-loglevel',
  'error',
  '-f',
  'webp_pipe',
  '-i',
  'pipe:0',
  '-frames:v',
  '1',
  '-q:v',
  '3',
  '-f',
  'image2',
  '-c:v',
  'mjpeg',
  'pipe:1',
];

function runFfmpegPipe(
  command: string,
  args: string[],
  inputBuffer: Buffer
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = execFile(command, args, {
      encoding: 'buffer',
      maxBuffer: FFMPEG_MAX_BUFFER,
      timeout: FFMPEG_TIMEOUT_MS,
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    child.stdout?.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr?.on('data', (chunk: Buffer) => stderrChunks.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve(Buffer.concat(stdoutChunks));
      } else {
        const errMsg = Buffer.concat(stderrChunks).toString('utf8').trim();
        reject(new Error(errMsg || `ffmpeg exited with code ${code}`));
      }
    });
    child.stdin?.end(inputBuffer);
  });
}

export function isWebpBuffer(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

export function isJpegBuffer(buf: Buffer): boolean {
  return (
    buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  );
}

/**
 * Converte um buffer WebP para JPEG via ffmpeg (local ou container wajato-evolution).
 * Evita que o WhatsApp receba ImageMessage em WebP sem thumbnail/dimensões e corte em 1:1.
 */
export async function convertWebpBufferToJpeg(
  inputBuffer: Buffer
): Promise<Buffer | null> {
  if (inputBuffer.length === 0) return null;
  if (isJpegBuffer(inputBuffer)) return inputBuffer;

  const localFfmpeg = process.env.FFMPEG_PATH?.trim() || 'ffmpeg';
  try {
    const out = await runFfmpegPipe(
      localFfmpeg,
      WEBP_TO_JPEG_ARGS,
      inputBuffer
    );
    if (isJpegBuffer(out)) return out;
  } catch {
    // Fallback para o ffmpeg dentro do container wajato-evolution
  }

  const containerName =
    process.env.EVOLUTION_DOCKER_CONTAINER?.trim() || 'wajato-evolution';
  try {
    const out = await runFfmpegPipe(
      'docker',
      ['exec', '-i', containerName, 'ffmpeg', ...WEBP_TO_JPEG_ARGS],
      inputBuffer
    );
    if (isJpegBuffer(out)) return out;
  } catch (err: unknown) {
    logger.warn('[ImageTranscode] Falha ao converter imagem WebP para JPEG', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return null;
}

function getUploadsDir(): string {
  return path.join(process.cwd(), 'public', 'uploads');
}

function extractLocalUploadFilename(mediaUrl: string): string | null {
  try {
    const pathname = mediaUrl.startsWith('/')
      ? mediaUrl.split('?')[0]
      : new URL(mediaUrl).pathname;
    const match = pathname.match(/^\/api\/uploads\/([^/]+)$/i);
    if (!match) return null;
    return path.basename(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}

function replaceUrlWebpWithJpg(mediaUrl: string, jpgFilename: string): string {
  if (mediaUrl.startsWith('/')) {
    return `/api/uploads/${jpgFilename}`;
  }
  const parsed = new URL(mediaUrl);
  parsed.pathname = `/api/uploads/${jpgFilename}`;
  return parsed.toString();
}

async function convertLocalUploadWebp(
  mediaUrl: string,
  webpFilename: string
): Promise<string> {
  const uploadsDir = getUploadsDir();
  const webpPath = path.join(uploadsDir, webpFilename);
  const jpgFilename = webpFilename.replace(/\.webp$/i, '.jpg');
  const jpgPath = path.join(uploadsDir, jpgFilename);

  if (fs.existsSync(jpgPath) && fs.statSync(jpgPath).size > 0) {
    return replaceUrlWebpWithJpg(mediaUrl, jpgFilename);
  }
  if (!fs.existsSync(webpPath)) {
    return mediaUrl;
  }

  const webpBuf = fs.readFileSync(webpPath);
  const jpegBuf = await convertWebpBufferToJpeg(webpBuf);
  if (!jpegBuf) return mediaUrl;

  fs.writeFileSync(jpgPath, jpegBuf);
  return replaceUrlWebpWithJpg(mediaUrl, jpgFilename);
}

async function convertExternalWebpUrl(mediaUrl: string): Promise<string> {
  const hash = crypto
    .createHash('sha256')
    .update(mediaUrl)
    .digest('hex')
    .slice(0, 16);
  const jpgFilename = `ext_webp_${hash}.jpg`;
  const uploadsDir = getUploadsDir();
  const jpgPath = path.join(uploadsDir, jpgFilename);

  if (fs.existsSync(jpgPath) && fs.statSync(jpgPath).size > 0) {
    return resolvePublicMediaUrl(`/api/uploads/${jpgFilename}`);
  }

  const res = await fetch(mediaUrl, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) return mediaUrl;

  const webpBuf = Buffer.from(await res.arrayBuffer());
  const jpegBuf = await convertWebpBufferToJpeg(webpBuf);
  if (!jpegBuf) return mediaUrl;

  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  fs.writeFileSync(jpgPath, jpegBuf);
  return resolvePublicMediaUrl(`/api/uploads/${jpgFilename}`);
}

/**
 * Garante que imagens `.webp` sejam enviadas ao WhatsApp como `.jpg`
 * (com cache em `public/uploads`), evitando o corte em 1:1 no iOS/Android.
 */
export async function ensureJpegUrlForWhatsApp(
  mediaUrl: string
): Promise<string> {
  const cleanPath = mediaUrl.split('?')[0].toLowerCase();
  if (!cleanPath.endsWith('.webp')) {
    return mediaUrl;
  }

  try {
    const localFilename = extractLocalUploadFilename(mediaUrl);
    if (localFilename && /\.webp$/i.test(localFilename)) {
      return await convertLocalUploadWebp(mediaUrl, localFilename);
    }
    if (/^https?:\/\//i.test(mediaUrl)) {
      return await convertExternalWebpUrl(mediaUrl);
    }
  } catch (err: unknown) {
    logger.warn('[ImageTranscode] Erro ao preparar imagem JPEG para envio', {
      mediaUrl,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return mediaUrl;
}
