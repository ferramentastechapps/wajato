import fs from 'fs';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  containsCopyableLinksOrCredentials,
  formatTextForSpeech,
  synthesizeReplyAudio,
} from '../chatbot/audio-tts';
import { _resetRateLimits, handleChatbotIncoming } from '../chatbot-processor';
import { evolutionApi } from '../evolution';
import { callLunaChatCompletions, isLunaProvider } from '../luna-ai';
import { prisma } from '../prisma';
import { makeChatbotConfig } from './chatbot-test-fixtures';

const { setMetadataMock, toStreamMock, closeMock, convertOggMock } = vi.hoisted(
  () => ({
    setMetadataMock: vi.fn().mockResolvedValue(undefined),
    toStreamMock: vi.fn(),
    closeMock: vi.fn(),
    convertOggMock: vi.fn(),
  })
);

vi.mock('msedge-tts', () => ({
  OUTPUT_FORMAT: {
    AUDIO_24KHZ_48KBITRATE_MONO_MP3: 'audio-24khz-48kbitrate-mono-mp3',
  },
  MsEdgeTTS: vi.fn().mockImplementation(function () {
    return {
      setMetadata: setMetadataMock,
      toStream: toStreamMock,
      close: closeMock,
    };
  }),
}));

vi.mock('../audio-transcode', () => ({
  convertAudioBufferToOggOpus: convertOggMock,
}));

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
    subscription: { findFirst: vi.fn().mockResolvedValue(null) },
    whatsAppInstance: { findUnique: vi.fn().mockResolvedValue(null) },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({}),
    sendMediaMessage: vi.fn().mockResolvedValue({}),
    sendAudioUrl: vi.fn().mockResolvedValue({}),
    findMessages: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../luna-ai', () => ({
  isLunaProvider: vi.fn().mockReturnValue(true),
  callLunaChatCompletions: vi
    .fn()
    .mockResolvedValue('Oi! Claro, já te explico como funciona.'),
}));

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

vi.mock('../warmup-schedule', () => ({
  isWithinBusinessHours: vi.fn().mockReturnValue(true),
}));

function makeAudioStream(data: Buffer) {
  return {
    async *[Symbol.asyncIterator]() {
      yield data;
    },
  };
}

const createdTtsFiles: string[] = [];

afterEach(() => {
  for (const f of createdTtsFiles.splice(0, createdTtsFiles.length)) {
    try {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    } catch {}
  }
});

beforeEach(() => {
  vi.clearAllMocks();
  _resetRateLimits();
  process.env.GEMINI_API_KEY = 'test-luna-key';
  delete process.env.OPENAI_API_KEY;
  delete process.env.TTS_PROVIDER;
  vi.mocked(isLunaProvider).mockReturnValue(true);
  vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValue(
    makeChatbotConfig({ aiEnabled: true })
  );
  vi.mocked(prisma.chatbotRule.findMany).mockResolvedValue([]);
  vi.mocked(prisma.chatMessage.findMany).mockResolvedValue([]);
  toStreamMock.mockReturnValue({
    audioStream: makeAudioStream(Buffer.from('fake-mp3-bytes')),
  });
  convertOggMock.mockResolvedValue(Buffer.from('OggS-fake-opus'));
});

describe('formatTextForSpeech & containsCopyableLinksOrCredentials', () => {
  it('limpa markdown e emojis para leitura natural', () => {
    expect(
      formatTextForSpeech('No *Zuxo Player*, clique em `Entrar` 😊\nTudo bem!')
    ).toBe('No Zuxo Player, clique em Entrar. Tudo bem!');
  });

  it('detecta links e credenciais que devem permanecer copiáveis', () => {
    expect(
      containsCopyableLinksOrCredentials('Acesse https://exemplo.com agora')
    ).toBe(true);
    expect(
      containsCopyableLinksOrCredentials('Usuário: `teste123`\nSenha: `abc`')
    ).toBe(true);
    expect(
      containsCopyableLinksOrCredentials('Claro! Pode abrir o app na sua TV.')
    ).toBe(false);
  });
});

describe('synthesizeReplyAudio', () => {
  it('usa OpenAI TTS automaticamente quando OPENAI_API_KEY está configurada', async () => {
    process.env.OPENAI_API_KEY = 'sk-openai-test';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => Buffer.from('OggS-openai-opus').buffer,
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      const out = await synthesizeReplyAudio('Oi! Como posso ajudar?');
      if (out?.fileName) {
        createdTtsFiles.push(
          path.join(process.cwd(), 'public', 'uploads', out.fileName)
        );
      }
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.openai.com/v1/audio/speech',
        expect.objectContaining({ method: 'POST' })
      );
      const bodyStr = String(
        (fetchMock.mock.calls[0][1] as { body?: string })?.body || ''
      );
      expect(bodyStr).toContain('gpt-4o-mini-tts');
      expect(bodyStr).toContain('instructions');
      expect(setMetadataMock).not.toHaveBeenCalled();
      expect(out?.provider).toBe('openai');
      expect(out?.mediaUrl).toMatch(/^\/api\/uploads\/tts_.*\.ogg$/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('usa Edge TTS (gratuito) quando OPENAI_API_KEY não está configurada', async () => {
    const out = await synthesizeReplyAudio('Oi! Tudo bem por aí?');
    if (out?.fileName) {
      createdTtsFiles.push(
        path.join(process.cwd(), 'public', 'uploads', out.fileName)
      );
    }
    expect(out).not.toBeNull();
    expect(out?.provider).toBe('edge-tts');
    expect(out?.mimeType).toBe('audio/ogg');
    expect(out?.mediaUrl).toMatch(/^\/api\/uploads\/tts_.*\.ogg$/);
  });

  it('faz fallback para Edge TTS se OpenAI TTS falhar', async () => {
    process.env.OPENAI_API_KEY = 'sk-openai-test';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'invalid_api_key',
      })
    );

    try {
      const out = await synthesizeReplyAudio('Oi! Como posso ajudar?');
      if (out?.fileName) {
        createdTtsFiles.push(
          path.join(process.cwd(), 'public', 'uploads', out.fileName)
        );
      }
      expect(out?.provider).toBe('edge-tts');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Chatbot resposta em áudio quando cliente envia áudio', () => {
  it('responde em nota de voz quando cliente envia áudio', async () => {
    process.env.GROQ_API_KEY = 'gsk_test_groq';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ text: 'Como funciona o plano mensal?' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      await handleChatbotIncoming('553192487292', '', 'marcelo', {
        mediaAttachments: [
          {
            mediaType: 'audio',
            mimeType: 'audio/ogg',
            base64: Buffer.from('ogg-in').toString('base64'),
            seconds: 4,
          },
        ],
      });

      expect(evolutionApi.sendAudioUrl).toHaveBeenCalledTimes(1);
      const sentUrl = vi.mocked(evolutionApi.sendAudioUrl).mock.calls[0][2];
      const sentName = sentUrl.split('/').pop();
      if (sentName) {
        createdTtsFiles.push(
          path.join(process.cwd(), 'public', 'uploads', sentName)
        );
      }
      expect(evolutionApi.sendAudioUrl).toHaveBeenCalledWith(
        'marcelo',
        '553192487292',
        expect.stringMatching(/^\/api\/uploads\/tts_.*\.ogg$/),
        'Oi! Claro, já te explico como funciona.'
      );
      expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
    } finally {
      delete process.env.GROQ_API_KEY;
      vi.unstubAllGlobals();
    }
  });

  it('envia em texto se a resposta contiver link ou credencial copiável', async () => {
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Segue o link: https://painelplus.site/#/checkout/123'
    );
    process.env.GROQ_API_KEY = 'gsk_test_groq';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ text: 'Me manda o link de pagamento' }),
      })
    );

    try {
      await handleChatbotIncoming('553192487292', '', 'marcelo', {
        mediaAttachments: [
          {
            mediaType: 'audio',
            mimeType: 'audio/ogg',
            base64: Buffer.from('ogg-in').toString('base64'),
          },
        ],
      });

      expect(evolutionApi.sendAudioUrl).not.toHaveBeenCalled();
      expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
        'marcelo',
        '553192487292',
        'Segue o link: https://painelplus.site/#/checkout/123',
        expect.any(Number)
      );
    } finally {
      delete process.env.GROQ_API_KEY;
      vi.unstubAllGlobals();
    }
  });
});
