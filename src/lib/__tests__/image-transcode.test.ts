import { EventEmitter } from 'events';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const execFileMock = vi.hoisted(() => vi.fn());
const fsMocks = vi.hoisted(() => ({
  existsSync: vi.fn(),
  statSync: vi.fn(),
  readFileSync: vi.fn(),
  writeFileSync: vi.fn(),
  mkdirSync: vi.fn(),
}));

vi.mock('child_process', () => ({
  execFile: execFileMock,
}));

vi.mock('fs', () => ({
  default: fsMocks,
  ...fsMocks,
}));

vi.mock('../logger', () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

import {
  convertWebpBufferToJpeg,
  ensureJpegUrlForWhatsApp,
  isJpegBuffer,
  isWebpBuffer,
} from '../image-transcode';

function makeFakeFfmpegChild(output: Buffer, exitCode = 0) {
  const child = new EventEmitter() as EventEmitter & {
    stdout: EventEmitter;
    stderr: EventEmitter;
    stdin: { end: (buf: Buffer) => void };
  };
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = {
    end: () => {
      queueMicrotask(() => {
        if (output.length > 0) {
          child.stdout.emit('data', output);
        }
        child.emit('close', exitCode);
      });
    },
  };
  return child;
}

describe('image-transcode', () => {
  const webpHeader = Buffer.from('524946460000000057454250', 'hex');
  const jpegHeader = Buffer.from('ffd8ffe000104a464946', 'hex');

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('identifica buffers WebP e JPEG pelos magic bytes', () => {
    expect(isWebpBuffer(webpHeader)).toBe(true);
    expect(isWebpBuffer(jpegHeader)).toBe(false);
    expect(isJpegBuffer(jpegHeader)).toBe(true);
    expect(isJpegBuffer(webpHeader)).toBe(false);
  });

  it('retorna URL inalterada quando a imagem não é WebP', async () => {
    await expect(
      ensureJpegUrlForWhatsApp(
        'https://wajato.ftech-apps.com.br/api/uploads/banner.jpg'
      )
    ).resolves.toBe('https://wajato.ftech-apps.com.br/api/uploads/banner.jpg');
    expect(fsMocks.existsSync).not.toHaveBeenCalled();
  });

  it('reaproveita o arquivo .jpg em cache quando o upload local .webp já foi convertido', async () => {
    fsMocks.existsSync.mockImplementation((p: string) =>
      String(p).endsWith('banner.jpg')
    );
    fsMocks.statSync.mockReturnValue({ size: 12345 });

    const out = await ensureJpegUrlForWhatsApp(
      'https://wajato.ftech-apps.com.br/api/uploads/banner.webp'
    );

    expect(out).toBe('https://wajato.ftech-apps.com.br/api/uploads/banner.jpg');
    expect(execFileMock).not.toHaveBeenCalled();
  });

  it('converte upload local .webp para .jpg via ffmpeg e retorna a URL .jpg', async () => {
    fsMocks.existsSync.mockImplementation((p: string) =>
      String(p).endsWith('banner.webp')
    );
    fsMocks.readFileSync.mockReturnValue(webpHeader);
    execFileMock.mockImplementationOnce(() =>
      makeFakeFfmpegChild(jpegHeader, 0)
    );

    const out = await ensureJpegUrlForWhatsApp('/api/uploads/banner.webp');

    expect(out).toBe('/api/uploads/banner.jpg');
    expect(fsMocks.writeFileSync).toHaveBeenCalledWith(
      expect.stringMatching(/banner\.jpg$/),
      jpegHeader
    );
  });

  it('retorna null se ffmpeg falhar ao converter buffer WebP', async () => {
    execFileMock.mockImplementation(() =>
      makeFakeFfmpegChild(Buffer.alloc(0), 1)
    );
    await expect(convertWebpBufferToJpeg(webpHeader)).resolves.toBeNull();
  });
});
