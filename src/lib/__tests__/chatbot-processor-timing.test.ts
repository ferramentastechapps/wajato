import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  handleChatbotIncoming,
  handleChatbotIncomingDebounced,
  _resetRateLimits,
  _setDebounceMs,
  setChatbotCooldown,
  isPhoneInCampaignCooldown,
} from '../chatbot-processor';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { makeChatbotConfig, makeChatbotRule } from './chatbot-test-fixtures';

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
    contact: { findUnique: vi.fn() },
    company: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    messageLog: { findFirst: vi.fn().mockResolvedValue(null) },
    chatbotConfig: { findUnique: vi.fn(), create: vi.fn() },
    chatbotRule: { findMany: vi.fn() },
    chatbotLog: { create: vi.fn(), findMany: vi.fn() },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({}),
    sendMediaMessage: vi.fn().mockResolvedValue({}),
    findMessages: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../warmup-schedule', () => ({
  isWithinBusinessHours: vi.fn(),
}));

describe('Chatbot Processor Cooldown & Timing Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetRateLimits();
    vi.mocked(prisma.contact.findUnique).mockResolvedValue(null);
  });

  it('deve suprimir o chatbot quando o contato estiver no período de cooldown pós-gancho', async () => {
    await setChatbotCooldown('5511988887777', 90);

    await handleChatbotIncoming(
      '5511988887777',
      'Quem é você?',
      'instancia-teste'
    );

    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
    expect(prisma.chatbotLog.create).not.toHaveBeenCalled();
  });

  it('deve identificar cooldown ativo via MessageLog no banco de dados', async () => {
    vi.mocked(prisma.messageLog.findFirst).mockResolvedValueOnce({
      id: 'log-123',
    } as unknown as Awaited<ReturnType<typeof prisma.messageLog.findFirst>>);

    const inCooldown = await isPhoneInCampaignCooldown('5511977776666');
    expect(inCooldown).toBe(true);
  });

  it('deve responder a mensagem que chega enquanto outra resposta está em andamento (caso Kaua)', async () => {
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValue(
      makeChatbotConfig()
    );

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValue([
      makeChatbotRule({
        id: 'rule-1',
        trigger: 'ajuda',
        response: 'Como posso te ajudar?',
      }),
      makeChatbotRule({
        id: 'rule-2',
        trigger: 'oi',
        response: 'Oi! Tudo bem?',
      }),
    ]);

    vi.mocked(evolutionApi.sendTextMessage).mockImplementationOnce(async () => {
      await new Promise((r) => setTimeout(r, 1500));
      return {};
    });

    const p1 = handleChatbotIncoming(
      '5511988887777',
      'ajuda',
      'instancia-teste'
    );
    await new Promise((r) => setTimeout(r, 300));
    const p2 = handleChatbotIncoming('5511988887777', 'oi', 'instancia-teste');
    await Promise.all([p1, p2]);

    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(2);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'instancia-teste',
      '5511988887777',
      'Como posso te ajudar?'
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'instancia-teste',
      '5511988887777',
      'Oi! Tudo bem?'
    );
  }, 15000);

  it('deve agrupar mensagens picadas e responder uma vez só após o silêncio (debounce)', async () => {
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValue(
      makeChatbotConfig()
    );

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValue([
      makeChatbotRule({
        id: 'rule-tv',
        trigger: 'televisão',
        matchType: 'CONTAINS',
        response: 'Pega sim! Na TV é pelo app Zuxo.',
      }),
    ]);

    _setDebounceMs(200);
    try {
      handleChatbotIncomingDebounced(
        '5511988887777',
        'Me explica como é',
        'instancia-teste'
      );
      await new Promise((r) => setTimeout(r, 100));
      handleChatbotIncomingDebounced(
        '5511988887777',
        'Pega em televisão?',
        'instancia-teste'
      );

      await new Promise((r) => setTimeout(r, 100));
      expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();

      await new Promise((r) => setTimeout(r, 600));
      expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(1);
      expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
        'instancia-teste',
        '5511988887777',
        'Pega sim! Na TV é pelo app Zuxo.'
      );
    } finally {
      _setDebounceMs(45_000);
    }
  }, 15000);
});
