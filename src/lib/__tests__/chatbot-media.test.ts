import fs from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  _resetRateLimits,
  _setDebounceMs,
  handleChatbotIncoming,
  handleChatbotIncomingDebounced,
} from '../chatbot-processor';
import { evolutionApi } from '../evolution';
import { callLunaChatCompletions, isLunaProvider } from '../luna-ai';
import { prisma } from '../prisma';
import { makeChatbotConfig } from './chatbot-test-fixtures';

vi.mock('../chatbot-memory', async () => {
  const actual =
    await vi.importActual<typeof import('../chatbot-memory')>(
      '../chatbot-memory'
    );
  return {
    ...actual,
    getContactMemory: vi.fn().mockResolvedValue(null),
    extractAndUpdateMemoryAsync: vi.fn(),
  };
});

vi.mock('../redis', () => ({
  redisConnection: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    exists: vi.fn().mockResolvedValue(0),
    del: vi.fn().mockResolvedValue(1),
    incr: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(1),
  },
}));

vi.mock('../prisma', () => ({
  prisma: {
    contact: { findUnique: vi.fn().mockResolvedValue(null) },
    company: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    messageLog: { findFirst: vi.fn().mockResolvedValue(null) },
    chatbotConfig: { findUnique: vi.fn(), create: vi.fn() },
    chatbotRule: { findMany: vi.fn().mockResolvedValue([]) },
    chatbotLog: { create: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
    chatMessage: { findMany: vi.fn().mockResolvedValue([]) },
    whatsAppInstance: { findUnique: vi.fn().mockResolvedValue(null) },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({}),
    sendMediaMessage: vi.fn().mockResolvedValue({}),
    findMessages: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../luna-ai', () => ({
  isLunaProvider: vi.fn().mockReturnValue(true),
  callLunaChatCompletions: vi
    .fn()
    .mockResolvedValue('Vi sua tela! Clique no botão Login.'),
}));

vi.mock('../warmup-schedule', () => ({
  isWithinBusinessHours: vi.fn().mockReturnValue(true),
}));

beforeEach(() => {
  vi.clearAllMocks();
  _resetRateLimits();
  process.env.GEMINI_API_KEY = 'test-luna-key';
  delete process.env.GROQ_API_KEY;
  vi.mocked(isLunaProvider).mockReturnValue(true);
  vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValue(
    makeChatbotConfig({ aiEnabled: true })
  );
  vi.mocked(prisma.chatbotRule.findMany).mockResolvedValue([]);
  vi.mocked(prisma.chatMessage.findMany).mockResolvedValue([]);
});

describe('Chatbot multimodal (imagem e áudio)', () => {
  it('envia imagem recebida sem legenda para o modelo multimodal da Luna', async () => {
    const imgBase64 = Buffer.from('png-bytes').toString('base64');

    await handleChatbotIncoming('553192487292', '', 'marcelo', {
      mediaAttachments: [
        {
          mediaType: 'image',
          mimeType: 'image/png',
          base64: imgBase64,
        },
      ],
    });

    expect(callLunaChatCompletions).toHaveBeenCalledTimes(1);
    const messages = vi.mocked(callLunaChatCompletions).mock.calls[0][1];
    expect(Array.isArray(messages[0].content)).toBe(true);
    const parts = messages[0].content as Array<{
      type: string;
      text?: string;
      image_url?: { url: string };
    }>;
    expect(parts[0].type).toBe('text');
    expect(parts[1]).toEqual({
      type: 'image_url',
      image_url: { url: `data:image/png;base64,${imgBase64}` },
    });
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'marcelo',
      '553192487292',
      'Vi sua tela! Clique no botão Login.',
      expect.any(Number)
    );
  });

  it('agrupa imagem sem legenda + texto posterior durante o debounce sem descartar a imagem', async () => {
    const imgBase64 = Buffer.from('debounced-img').toString('base64');
    _setDebounceMs(80);
    try {
      handleChatbotIncomingDebounced('553192487292', '', 'marcelo', {
        mediaAttachments: [
          { mediaType: 'image', mimeType: 'image/jpeg', base64: imgBase64 },
        ],
      });
      await new Promise((r) => setTimeout(r, 30));
      handleChatbotIncomingDebounced(
        '553192487292',
        'Onde faço login?',
        'marcelo'
      );

      await new Promise((r) => setTimeout(r, 200));
      expect(callLunaChatCompletions).toHaveBeenCalledTimes(1);
      const messages = vi.mocked(callLunaChatCompletions).mock.calls[0][1];
      const parts = messages[0].content as Array<{
        type: string;
        text?: string;
        image_url?: { url: string };
      }>;
      expect(parts[0].text).toContain('Onde faço login?');
      expect(parts[1]).toEqual({
        type: 'image_url',
        image_url: { url: `data:image/jpeg;base64,${imgBase64}` },
      });
    } finally {
      _setDebounceMs(15_000);
    }
  });

  it('transcreve áudio via Groq Whisper quando GROQ_API_KEY está configurada', async () => {
    process.env.GROQ_API_KEY = 'gsk_test_groq_key';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ text: 'Quero testar no celular Samsung' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      await handleChatbotIncoming('553192487292', '', 'marcelo', {
        mediaAttachments: [
          {
            mediaType: 'audio',
            mimeType: 'audio/ogg',
            base64: Buffer.from('ogg-bytes').toString('base64'),
            seconds: 5,
          },
        ],
      });

      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.groq.com/openai/v1/audio/transcriptions',
        expect.objectContaining({ method: 'POST' })
      );
      const messages = vi.mocked(callLunaChatCompletions).mock.calls[0][1];
      expect(typeof messages[0].content).toBe('string');
      expect(messages[0].content).toContain('Quero testar no celular Samsung');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('orienta a IA honestamente quando áudio não pode ser transcrito', async () => {
    await handleChatbotIncoming('553192487292', '', 'marcelo', {
      mediaAttachments: [
        {
          mediaType: 'audio',
          mimeType: 'audio/ogg',
          base64: Buffer.from('ogg-bytes').toString('base64'),
          seconds: 6,
        },
      ],
    });

    expect(callLunaChatCompletions).toHaveBeenCalledTimes(1);
    const messages = vi.mocked(callLunaChatCompletions).mock.calls[0][1];
    expect(String(messages[0].content)).toContain('ÁUDIO SEM TRANSCRIÇÃO');
  });

  it('anexa imagem recente do histórico local quando cliente referencia foto enviada antes', async () => {
    const recentImg = Buffer.from('recent-screen-img').toString('base64');
    const msgId = `TESTHIST_${Date.now()}`;
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    const filePath = path.join(uploadDir, `chat_${msgId}.jpg`);
    fs.writeFileSync(filePath, Buffer.from(recentImg, 'base64'));

    vi.mocked(prisma.chatMessage.findMany).mockResolvedValueOnce([
      {
        mediaUrl: `/api/uploads/chat_${msgId}.jpg`,
        mimeType: 'image/jpeg',
        body: '[Imagem]',
      } as never,
    ]);

    try {
      await handleChatbotIncoming(
        '553192487292',
        'Essa é a foto da tela',
        'marcelo'
      );

      expect(callLunaChatCompletions).toHaveBeenCalledTimes(1);
      const messages = vi.mocked(callLunaChatCompletions).mock.calls[0][1];
      const parts = messages[0].content as Array<{
        type: string;
        text?: string;
        image_url?: { url: string };
      }>;
      expect(parts[0].text).toContain('Essa é a foto da tela');
      expect(parts[1]).toEqual({
        type: 'image_url',
        image_url: { url: `data:image/jpeg;base64,${recentImg}` },
      });
    } finally {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
  });
});
