import { execFile } from 'child_process';
import { logger } from './logger';

const FFMPEG_TIMEOUT_MS = 15_000;
const FFMPEG_MAX_BUFFER = 15 * 1024 * 1024;
const OGG_ARGS = [
  '-y',
  '-loglevel',
  'error',
  '-i',
  'pipe:0',
  '-c:a',
  'libopus',
  '-b:a',
  '32k',
  '-ac',
  '1',
  '-ar',
  '24000',
  '-f',
  'ogg',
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

function isValidOggBuffer(buf: Buffer): boolean {
  return buf.length > 4 && buf.subarray(0, 4).toString('ascii') === 'OggS';
}

/**
 * Converte um buffer de áudio (MP3, WebM, WAV, M4A etc.) para OGG/Opus
 * compatível com nota de voz nativa (PTT) do WhatsApp.
 */
export async function convertAudioBufferToOggOpus(
  inputBuffer: Buffer
): Promise<Buffer | null> {
  if (inputBuffer.length === 0) return null;
  if (isValidOggBuffer(inputBuffer)) return inputBuffer;

  const localFfmpeg = process.env.FFMPEG_PATH?.trim() || 'ffmpeg';
  try {
    const out = await runFfmpegPipe(localFfmpeg, OGG_ARGS, inputBuffer);
    if (isValidOggBuffer(out)) return out;
  } catch {
    // Fallback para o ffmpeg dentro do container wajato-evolution
  }

  const containerName =
    process.env.EVOLUTION_DOCKER_CONTAINER?.trim() || 'wajato-evolution';
  try {
    const out = await runFfmpegPipe(
      'docker',
      ['exec', '-i', containerName, 'ffmpeg', ...OGG_ARGS],
      inputBuffer
    );
    if (isValidOggBuffer(out)) return out;
  } catch (err: unknown) {
    logger.warn('[AudioTranscode] Falha ao converter áudio para OGG/Opus', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return null;
}
