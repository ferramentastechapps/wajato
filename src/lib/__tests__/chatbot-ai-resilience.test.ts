import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _resetRateLimits, handleChatbotIncoming } from '../chatbot-processor';
import { evolutionApi } from '../evolution';
import { callLunaChatCompletions, isLunaProvider } from '../luna-ai';
import { prisma } from '../prisma';
import { sendSystemAlert } from '../system-alert';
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
  callLunaChatCompletions: vi.fn(),
}));

vi.mock('../system-alert', () => ({
  sendSystemAlert: vi.fn().mockResolvedValue(true),
}));

vi.mock('../warmup-schedule', () => ({
  isWithinBusinessHours: vi.fn().mockReturnValue(true),
}));

describe('Resiliência da IA do chatbot (fallback Groq e alerta ao dono)', () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalGroqKey = process.env.GROQ_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    _resetRateLimits();
    process.env.GEMINI_API_KEY = 'test-luna-key';
    vi.mocked(isLunaProvider).mockReturnValue(true);
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValue(
      makeChatbotConfig({ aiEnabled: true })
    );
    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValue([]);
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalGeminiKey;
    process.env.GROQ_API_KEY = originalGroqKey;
  });

  it('usa fallback Groq quando a Luna falha e responde o cliente normalmente', async () => {
    process.env.GROQ_API_KEY = 'gsk_test_fallback';
    const abortErr = new Error('This operation was aborted');
    abortErr.name = 'AbortError';
    vi.mocked(callLunaChatCompletions).mockRejectedValueOnce(abortErr);

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: { content: 'Oi! Posso liberar seu teste grátis agora.' },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await handleChatbotIncoming(
      '5521986901514',
      'Olá! Quero testar os canais da Cine On.',
      'cineon'
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer gsk_test_fallback',
        }),
      })
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'cineon',
      '5521986901514',
      'Oi! Posso liberar seu teste grátis agora.',
      expect.any(Number)
    );
    expect(prisma.chatbotLog.create).toHaveBeenCalledWith({
      data: {
        phone: '5521986901514',
        messageIn: 'Olá! Quero testar os canais da Cine On.',
        messageOut: 'Oi! Posso liberar seu teste grátis agora.',
        source: 'AI',
      },
    });
    expect(sendSystemAlert).not.toHaveBeenCalled();
  });

  it('alerta o dono via sendSystemAlert se a Luna falhar e não houver fallback disponível', async () => {
    delete process.env.GROQ_API_KEY;
    const abortErr = new Error('This operation was aborted');
    abortErr.name = 'AbortError';
    vi.mocked(callLunaChatCompletions).mockRejectedValueOnce(abortErr);

    await handleChatbotIncoming(
      '5521986901514',
      'Olá! Quero testar os canais da Cine On.',
      'cineon'
    );

    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
    expect(sendSystemAlert).toHaveBeenCalledTimes(1);
    const alertMsg = vi.mocked(sendSystemAlert).mock.calls[0][0];
    expect(alertMsg).toContain('5521986901514');
    expect(alertMsg).toContain('cineon');
    expect(alertMsg).toContain('This operation was aborted');
  });

  it('remove vazamento de /final e </commentary> antes de enviar a resposta ao lead', async () => {
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Rascunho duplicado\n/final\n</commentary>🎬 Olá, seja bem-vindo à Cine ON!'
    );

    await handleChatbotIncoming(
      '5521986901514',
      'Olá! Quero testar os canais da Cine On.',
      'cineon'
    );

    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'cineon',
      '5521986901514',
      '🎬 Olá, seja bem-vindo à Cine ON!',
      expect.any(Number)
    );
  });
});
