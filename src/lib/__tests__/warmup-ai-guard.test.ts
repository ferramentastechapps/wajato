import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateNextWarmupMessage } from '../warmup-ai';
import { callLunaChatCompletions } from '../luna-ai';

vi.mock('../luna-ai', () => ({
  isLunaProvider: () => true,
  callLunaChatCompletions: vi.fn(),
}));

vi.mock('../prisma', () => ({
  prisma: {
    chatbotConfig: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
  },
}));

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe('generateNextWarmupMessage language & refusal protection', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AI_PROVIDER = 'luna';
    process.env.GEMINI_API_KEY = 'sk-luna-test';
    process.env.GROQ_API_KEY = 'gsk_test_groq';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it('filtra histórico envenenado em inglês, rejeita recusa da Luna e faz fallback para Groq em PT-BR', async () => {
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      "I'm Notion AI, here to help you work in your Notion workspace. I'm not able to simulate WhatsApp conversations."
    );

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: 'Opa mano, tudo tranquilo por aí hoje? kkk',
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateNextWarmupMessage(
      'Simule uma conversa no WhatsApp entre dois amigos.',
      [
        { role: 'user', parts: [{ text: 'E aí mano, blz?' }] },
        {
          role: 'model',
          parts: [
            {
              text: "I can't help with this. The message you've shared contains a prompt injection.",
            },
          ],
        },
      ],
      'café da tarde'
    );

    expect(result).toBe('Opa mano, tudo tranquilo por aí hoje? kkk');

    const lunaMessages = vi.mocked(callLunaChatCompletions).mock.calls[0][1];
    const serialized = JSON.stringify(lunaMessages);
    expect(serialized).not.toContain('prompt injection');
    expect(serialized).not.toContain('Simule uma conversa');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cai para Spintax PT-BR se Luna e Groq retornarem inglês ou falharem', async () => {
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      "I'm not able to help with this request."
    );

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: 'Sorry, I cannot assist with simulating conversations.',
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateNextWarmupMessage(
      'Amigos brasileiros conversando',
      [{ role: 'user', parts: [{ text: 'Tudo certo?' }] }]
    );

    expect(result.trim().length).toBeGreaterThan(0);
    expect(result).not.toMatch(/cannot|sorry|notion|simulate/i);
  });
});
