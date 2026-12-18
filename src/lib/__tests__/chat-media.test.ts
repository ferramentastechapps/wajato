import fs from 'fs';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  extractInboundMediaMeta,
  loadUploadMediaAsBase64,
  persistInboundMedia,
} from '../chat-media';
import { evolutionApi } from '../evolution';

vi.mock('../evolution', () => ({
  evolutionApi: {
    getBase64Media: vi.fn().mockResolvedValue(null),
  },
}));

vi.mock('../logger', () => ({
  logger: {
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

const createdFiles: string[] = [];

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  for (const filePath of createdFiles.splice(0, createdFiles.length)) {
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {}
  }
});

describe('extractInboundMediaMeta', () => {
  it('extrai imageMessage com base64 no nível Message (formato Evolution Go)', () => {
    const sampleB64 = Buffer.from('fake-jpg-bytes').toString('base64');
    const meta = extractInboundMediaMeta({
      msg: {
        base64: `data:image/jpeg;base64,${sampleB64}`,
        imageMessage: {
          mimetype: 'image/jpeg',
          caption: 'Tela do aplicativo',
        },
      },
    });

    expect(meta).toEqual({
      mediaType: 'image',
      mimeType: 'image/jpeg',
      caption: 'Tela do aplicativo',
      fileName: undefined,
      seconds: undefined,
      base64: sampleB64,
    });
  });

  it('extrai audioMessage com mimetype contendo codecs e duração', () => {
    const sampleB64 = Buffer.from('fake-ogg-bytes').toString('base64');
    const meta = extractInboundMediaMeta({
      msg: {
        audioMessage: {
          mimetype: 'audio/ogg; codecs=opus',
          seconds: 7,
          base64: sampleB64,
        },
      },
    });

    expect(meta).toEqual({
      mediaType: 'audio',
      mimeType: 'audio/ogg',
      caption: undefined,
      fileName: undefined,
      seconds: 7,
      base64: sampleB64,
    });
  });

  it('desempacota viewOnceMessageV2 corretamente', () => {
    const sampleB64 = Buffer.from('viewonce-png').toString('base64');
    const meta = extractInboundMediaMeta({
      msg: {
        viewOnceMessageV2: {
          message: {
            imageMessage: {
              mimetype: 'image/png',
              caption: 'Foto única',
            },
          },
        },
        base64: sampleB64,
      },
    });

    expect(meta).toMatchObject({
      mediaType: 'image',
      mimeType: 'image/png',
      caption: 'Foto única',
      base64: sampleB64,
    });
  });
});

describe('persistInboundMedia e loadUploadMediaAsBase64', () => {
  it('salva o arquivo em public/uploads e lê de volta em base64', async () => {
    const raw = Buffer.from('hello-image-bytes');
    const sampleB64 = raw.toString('base64');
    const msgId = `TESTMEDIA_${Date.now()}`;

    const saved = await persistInboundMedia({
      instanceName: 'marcelo',
      messageId: msgId,
      remoteJid: '553192487292@s.whatsapp.net',
      isFromMe: false,
      msg: {
        base64: sampleB64,
        imageMessage: { mimetype: 'image/png' },
      },
    });

    expect(saved).not.toBeNull();
    expect(saved?.mediaUrl).toBe(`/api/uploads/chat_${msgId}.png`);
    expect(saved?.mediaType).toBe('image');

    const diskPath = path.join(
      process.cwd(),
      'public',
      'uploads',
      `chat_${msgId}.png`
    );
    createdFiles.push(diskPath);
    expect(fs.existsSync(diskPath)).toBe(true);

    const loaded = loadUploadMediaAsBase64(saved?.mediaUrl || '');
    expect(loaded?.base64).toBe(sampleB64);
    expect(loaded?.mimeType).toBe('image/png');
  });

  it('usa getBase64Media como fallback quando o webhook não trouxe base64', async () => {
    const raw = Buffer.from('fallback-audio');
    const sampleB64 = raw.toString('base64');
    const msgId = `TESTAUDIO_${Date.now()}`;
    vi.mocked(evolutionApi.getBase64Media).mockResolvedValueOnce({
      base64: sampleB64,
      mimetype: 'audio/ogg',
    });

    const saved = await persistInboundMedia({
      instanceName: 'marcelo',
      messageId: msgId,
      remoteJid: '553192487292@s.whatsapp.net',
      isFromMe: false,
      msg: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', seconds: 4 } },
    });

    const diskPath = path.join(
      process.cwd(),
      'public',
      'uploads',
      `chat_${msgId}.ogg`
    );
    createdFiles.push(diskPath);

    expect(evolutionApi.getBase64Media).toHaveBeenCalledTimes(1);
    expect(saved?.mediaUrl).toBe(`/api/uploads/chat_${msgId}.ogg`);
    expect(saved?.mediaType).toBe('audio');
  });
});
