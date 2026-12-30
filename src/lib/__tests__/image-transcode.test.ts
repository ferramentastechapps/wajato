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
  getImageDimensions,
  isJpegBuffer,
  isWebpBuffer,
  needsWhatsAppPadding,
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

  it('retorna URL inalterada quando não é imagem suportada', async () => {
    await expect(
      ensureJpegUrlForWhatsApp('https://wajato.ftech-apps.com.br/api/uploads/doc.pdf')
    ).resolves.toBe('https://wajato.ftech-apps.com.br/api/uploads/doc.pdf');
    expect(fsMocks.existsSync).not.toHaveBeenCalled();
  });

  it('lê dimensões JPEG/PNG e decide preenchimento sem corte', () => {
    // JPEG mínimo com SOF0 1920x1080
    const jpg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08]),
      Buffer.from([0x04, 0x38, 0x07, 0x80, 0x03]),
      Buffer.alloc(9), Buffer.from([0xff, 0xd9]),
    ]);
    expect(getImageDimensions(jpg)).toEqual({ width: 1920, height: 1080 });
    expect(needsWhatsAppPadding({ width: 1920, height: 1080 })).toBe(true);
    expect(needsWhatsAppPadding({ width: 1080, height: 1920 })).toBe(true);
    expect(needsWhatsAppPadding({ width: 1080, height: 1080 })).toBe(false);
    expect(needsWhatsAppPadding(null)).toBe(false);
    const png = Buffer.alloc(24);
    png.write('PNG', 1, 'ascii'); png.writeUInt32BE(800, 16); png.writeUInt32BE(600, 20);
    expect(getImageDimensions(png)).toEqual({ width: 800, height: 600 });
  });

  it('reaproveita cache _wab.jpg já normalizado (blur-fill)', async () => {
    fsMocks.existsSync.mockImplementation((p: string) =>
      String(p).endsWith('banner_wab.jpg')
    );
    fsMocks.statSync.mockReturnValue({ size: 12345 });
    const out = await ensureJpegUrlForWhatsApp(
      'https://wajato.ftech-apps.com.br/api/uploads/banner.jpg'
    );
    expect(out).toBe('https://wajato.ftech-apps.com.br/api/uploads/banner_wab.jpg');
    expect(execFileMock).not.toHaveBeenCalled();
  });

  it('JPG largo de template ganha blur-fill (_wab.jpg), sem corte e sem borda preta', async () => {
    const wideJpg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08]),
      Buffer.from([0x04, 0x38, 0x07, 0x80, 0x03]),
      Buffer.alloc(9), Buffer.from([0xff, 0xd9]),
    ]);
    fsMocks.existsSync.mockImplementation((p: string) =>
      String(p).endsWith('banner.jpg')
    );
    fsMocks.readFileSync.mockReturnValue(wideJpg);
    execFileMock.mockImplementationOnce(() =>
      makeFakeFfmpegChild(jpegHeader, 0)
    );
    const out = await ensureJpegUrlForWhatsApp('/api/uploads/banner.jpg');
    expect(out).toBe('/api/uploads/banner_wab.jpg');
    // ffmpeg chamado com blur-fill da própria imagem: sem pad preto
    const args = execFileMock.mock.calls[0][1] as string[];
    expect(args.join(' ')).toContain('gblur');
    expect(args.join(' ')).toContain('overlay');
    expect(args.join(' ')).not.toContain('color=black');
    expect(args.join(' ')).not.toContain('pad=');
    expect(fsMocks.writeFileSync).toHaveBeenCalledWith(
      expect.stringMatching(/banner_wab\.jpg$/),
      jpegHeader
    );
  });

  it('converte upload local .webp largo para _wab.jpg via ffmpeg', async () => {
    fsMocks.existsSync.mockImplementation((p: string) =>
      String(p).endsWith('banner.webp')
    );
    fsMocks.readFileSync.mockReturnValue(webpHeader);
    execFileMock.mockImplementationOnce(() =>
      makeFakeFfmpegChild(jpegHeader, 0)
    );
    const out = await ensureJpegUrlForWhatsApp('/api/uploads/banner.webp');
    expect(out).toBe('/api/uploads/banner_wab.jpg');
  });

  it('retorna null se ffmpeg falhar ao converter buffer WebP', async () => {
    execFileMock.mockImplementation(() =>
      makeFakeFfmpegChild(Buffer.alloc(0), 1)
    );
    await expect(convertWebpBufferToJpeg(webpHeader)).resolves.toBeNull();
  });
});
