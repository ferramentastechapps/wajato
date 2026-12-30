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

export interface ImageDimensions { width: number; height: number }

/** Dimensões de JPEG/PNG/WebP lidas do cabeçalho, sem depender de lib externa. */
export function getImageDimensions(buf: Buffer): ImageDimensions | null {
  // PNG: IHDR
  if (buf.length >= 24 && buf.subarray(1, 4).toString('ascii') === 'PNG') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // WebP
  if (isWebpBuffer(buf) && buf.length >= 30) {
    const kind = buf.subarray(12, 16).toString('ascii');
    if (kind === 'VP8X') {
      return {
        width: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
        height: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
      };
    }
    if (kind === 'VP8L' && buf.length >= 25) {
      const b = buf.readUInt32LE(21);
      return { width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) };
    }
    if (kind === 'VP8 ' && buf.length >= 30) {
      return {
        width: buf.readUInt16LE(26) & 0x3fff,
        height: buf.readUInt16LE(28) & 0x3fff,
      };
    }
    return null;
  }
  // JPEG: procura marcador SOF0/SOF2
  if (isJpegBuffer(buf)) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xc0 || marker === 0xc2) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const len = buf.readUInt16BE(i + 2);
      if (len < 2) return null;
      i += 2 + len;
    }
  }
  return null;
}

/**
 * O WhatsApp corta as laterais (ou topo/base) da prévia de imagem com legenda
 * quando a proporção foge do quadrado — foi o corte do template CineON/Zuxo.
 * Imagem quase quadrada passa direto; o resto ganha preenchimento desfocado da própria imagem, nunca corte nem borda preta.
 */
export function needsWhatsAppPadding(d: ImageDimensions | null): boolean {
  if (!d || d.width <= 0 || d.height <= 0) return false;
  const ratio = d.width / d.height;
  return ratio > 1.05 || ratio < 0.95;
}

// Preenche o quadrado com a própria imagem ampliada e desfocada (blur-fill):
// sem faixa/borda preta e sem cortar a imagem original, que vai inteira no centro.
const WHATSAPP_PAD_FILTER =
  "scale='min(1600,iw)':'min(1600,ih)':force_original_aspect_ratio=decrease,split[a][b];" +
  "[a]scale=w='max(iw,ih)':h='max(iw,ih)':force_original_aspect_ratio=increase," +
  "crop=w='min(iw,ih)':h='min(iw,ih)',gblur=sigma=40,eq=brightness=-0.08:saturation=1.1[bg];" +
  "[bg][b]overlay=x='(W-w)/2':y='(H-h)/2'";

function whatsappJpegArgs(inputIsWebp: boolean): string[] {
  return [
    '-y', '-loglevel', 'error',
    ...(inputIsWebp ? ['-f', 'webp_pipe'] : []),
    '-i', 'pipe:0',
    '-frames:v', '1',
    '-vf', WHATSAPP_PAD_FILTER,
    '-q:v', '3',
    '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1',
  ];
}

/** JPEG quadrado com blur-fill (imagem inteira visível, sem borda preta), via ffmpeg local/container. */
export async function normalizeImageBufferForWhatsApp(
  inputBuffer: Buffer
): Promise<Buffer | null> {
  if (inputBuffer.length === 0) return null;
  const args = whatsappJpegArgs(isWebpBuffer(inputBuffer));
  const localFfmpeg = process.env.FFMPEG_PATH?.trim() || 'ffmpeg';
  try {
    const out = await runFfmpegPipe(localFfmpeg, args, inputBuffer);
    if (isJpegBuffer(out)) return out;
  } catch { /* fallback container */ }
  const containerName =
    process.env.EVOLUTION_DOCKER_CONTAINER?.trim() || 'wajato-evolution';
  try {
    const out = await runFfmpegPipe('docker', ['exec', '-i', containerName, 'ffmpeg', ...args], inputBuffer);
    if (isJpegBuffer(out)) return out;
  } catch (err: unknown) {
    logger.warn('[ImageTranscode] Falha ao normalizar imagem p/ WhatsApp', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return null;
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

async function normalizeLocalUpload(
  mediaUrl: string,
  filename: string
): Promise<string> {
  const uploadsDir = getUploadsDir();
  const srcPath = path.join(uploadsDir, filename);
  const jpgFilename = filename.replace(/\.[^.]+$/, '') + '_wab.jpg';
  const jpgPath = path.join(uploadsDir, jpgFilename);

  if (fs.existsSync(jpgPath) && fs.statSync(jpgPath).size > 0) {
    return replaceUrlWebpWithJpg(mediaUrl, jpgFilename);
  }
  if (!fs.existsSync(srcPath)) return mediaUrl;

  const buf = fs.readFileSync(srcPath);
  const dims = getImageDimensions(buf);
  // JPEG quase quadrado já abre inteiro: não mexe.
  if (isJpegBuffer(buf) && dims && !needsWhatsAppPadding(dims)) return mediaUrl;

  const jpegBuf = await normalizeImageBufferForWhatsApp(buf);
  if (!jpegBuf) {
    // Fallback antigo: pelo menos WebP vira JPEG.
    if (isWebpBuffer(buf)) {
      const fallback = await convertWebpBufferToJpeg(buf);
      if (fallback) {
        const fbName = filename.replace(/\.webp$/i, '.jpg');
        fs.writeFileSync(path.join(uploadsDir, fbName), fallback);
        return replaceUrlWebpWithJpg(mediaUrl, fbName);
      }
    }
    return mediaUrl;
  }
  fs.writeFileSync(jpgPath, jpegBuf);
  return replaceUrlWebpWithJpg(mediaUrl, jpgFilename);
}

async function normalizeExternalImageUrl(mediaUrl: string): Promise<string> {
  const hash = crypto.createHash('sha256').update(mediaUrl).digest('hex').slice(0, 16);
  const jpgFilename = `ext_img_${hash}_wab.jpg`;
  const uploadsDir = getUploadsDir();
  const jpgPath = path.join(uploadsDir, jpgFilename);

  if (fs.existsSync(jpgPath) && fs.statSync(jpgPath).size > 0) {
    return resolvePublicMediaUrl(`/api/uploads/${jpgFilename}`);
  }
  const res = await fetch(mediaUrl, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) return mediaUrl;
  const buf = Buffer.from(await res.arrayBuffer());
  const dims = getImageDimensions(buf);
  if (isJpegBuffer(buf) && dims && !needsWhatsAppPadding(dims)) return mediaUrl;

  const jpegBuf = await normalizeImageBufferForWhatsApp(buf);
  if (!jpegBuf) return mediaUrl;
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  fs.writeFileSync(jpgPath, jpegBuf);
  return resolvePublicMediaUrl(`/api/uploads/${jpgFilename}`);
}

/**
 * Garante imagem inteira na prévia do WhatsApp, qualquer formato de origem:
 * WebP/PNG viram JPEG e imagem larga/alta ganha blur-fill até quadrada (sem borda preta)
 * (cache `_wab.jpg` em public/uploads) — nunca corte lateral.
 * O conserto de 24/12 só convertia WebP; JPG largo de template passava
 * direto e o WhatsApp cortava as laterais na legenda.
 */
export async function ensureJpegUrlForWhatsApp(
  mediaUrl: string
): Promise<string> {
  const cleanPath = mediaUrl.split('?')[0].toLowerCase();
  if (!/\.(webp|jpe?g|png)$/.test(cleanPath)) return mediaUrl;

  try {
    const localFilename = extractLocalUploadFilename(mediaUrl);
    if (localFilename) return await normalizeLocalUpload(mediaUrl, localFilename);
    if (/^https?:\/\//i.test(mediaUrl)) return await normalizeExternalImageUrl(mediaUrl);
  } catch (err: unknown) {
    logger.warn('[ImageTranscode] Erro ao preparar imagem JPEG para envio', {
      mediaUrl,
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return mediaUrl;
}
