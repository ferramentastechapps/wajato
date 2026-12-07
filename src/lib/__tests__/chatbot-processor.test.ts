import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleChatbotIncoming, _resetRateLimits } from '../chatbot-processor';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { isWithinBusinessHours } from '../warmup-schedule';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { makeChatbotConfig, makeChatbotRule } from './chatbot-test-fixtures';

// Mock do redis
vi.mock('../redis', () => {
  return {
    redisConnection: {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue('OK'),
      exists: vi.fn().mockResolvedValue(0),
      del: vi.fn().mockResolvedValue(1),
      incr: vi.fn().mockResolvedValue(1),
      expire: vi.fn().mockResolvedValue(1),
    },
  };
});

// Mock do prisma
vi.mock('../prisma', () => {
  return {
    prisma: {
      contact: {
        findUnique: vi.fn(),
      },
      company: {
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn().mockResolvedValue(null),
      },
      messageLog: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      chatbotConfig: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      chatbotRule: {
        findMany: vi.fn(),
      },
      chatbotLog: {
        create: vi.fn(),
        findMany: vi.fn(),
      },
    },
  };
});

// Mock da Evolution API
vi.mock('../evolution', () => {
  return {
    evolutionApi: {
      sendTextMessage: vi.fn().mockResolvedValue({}),
      sendMediaMessage: vi.fn().mockResolvedValue({}),
      findMessages: vi.fn().mockResolvedValue([]),
    },
  };
});

// Mock do schedule de horário comercial
vi.mock('../warmup-schedule', () => {
  return {
    isWithinBusinessHours: vi.fn(),
  };
});

// Mock do Google Generative AI (Gemini)
vi.mock('@google/generative-ai', () => {
  const generateContentMock = vi.fn().mockResolvedValue({
    response: {
      text: () => 'Olá, sou a IA!',
    },
  });
  const getGenerativeModelMock = vi.fn().mockReturnValue({
    generateContent: generateContentMock,
  });

  return {
    GoogleGenerativeAI: vi.fn().mockImplementation(function (this: unknown) {
      return {
        getGenerativeModel: getGenerativeModelMock,
      };
    }),
  };
});

describe('Chatbot Processor Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetRateLimits();
    vi.mocked(prisma.contact.findUnique).mockResolvedValue(null);
  });

  it('deve ignorar mensagem se estiver fora do horário comercial', async () => {
    // Configura horário comercial habilitado e simula estar fora dele (retorna false)
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce(
      makeChatbotConfig({ businessHoursOnly: true })
    );
    vi.mocked(isWithinBusinessHours).mockReturnValueOnce(false);

    await handleChatbotIncoming('5511999999999', 'Olá', 'instancia-teste');

    expect(isWithinBusinessHours).toHaveBeenCalledWith(8, 18);
    expect(prisma.chatbotRule.findMany).not.toHaveBeenCalled();
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('deve responder e logar baseado em uma regra EXACT de palavra-chave', async () => {
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce(
      makeChatbotConfig()
    );

    // Regra cadastrada para "ajuda"
    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([
      makeChatbotRule({
        id: 'rule-1',
        trigger: 'ajuda',
        response: 'Como posso te ajudar?',
      }),
    ]);

    await handleChatbotIncoming('5511999999999', 'ajuda', 'instancia-teste');

    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'instancia-teste',
      '5511999999999',
      'Como posso te ajudar?'
    );
    expect(prisma.chatbotLog.create).toHaveBeenCalledWith({
      data: {
        phone: '5511999999999',
        messageIn: 'ajuda',
        messageOut: 'Como posso te ajudar?',
        source: 'RULE',
      },
    });
  });

  it('deve responder e logar baseado em uma regra CONTAINS de palavra-chave', async () => {
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce(
      makeChatbotConfig()
    );

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([
      makeChatbotRule({
        id: 'rule-2',
        trigger: 'preço',
        matchType: 'CONTAINS',
        response: 'Nossos planos começam em R$99.',
      }),
    ]);

    await handleChatbotIncoming(
      '5511999999999',
      'Qual o preço dos planos?',
      'instancia-teste'
    );

    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'instancia-teste',
      '5511999999999',
      'Nossos planos começam em R$99.'
    );
  });

  it('deve enviar a resposta da regra como mídia com legenda quando a regra tem imagem', async () => {
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce(
      makeChatbotConfig()
    );

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([
      makeChatbotRule({
        id: 'rule-img',
        trigger: 'catalogo',
        response: 'Segue nosso catálogo!',
        imageUrl: 'https://exemplo.com/catalogo.jpg',
      }),
    ]);

    await handleChatbotIncoming('5511999999999', 'catalogo', 'instancia-teste');

    expect(evolutionApi.sendMediaMessage).toHaveBeenCalledWith(
      'instancia-teste',
      '5511999999999',
      'https://exemplo.com/catalogo.jpg',
      'image',
      'Segue nosso catálogo!'
    );
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
    expect(prisma.chatbotLog.create).toHaveBeenCalledWith({
      data: {
        phone: '5511999999999',
        messageIn: 'catalogo',
        messageOut: 'Segue nosso catálogo!',
        source: 'RULE',
      },
    });
  });

  it('deve cair para texto puro se o envio da imagem da regra falhar (blindagem)', async () => {
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce(
      makeChatbotConfig()
    );

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([
      makeChatbotRule({
        id: 'rule-img-fail',
        trigger: 'catalogo',
        response: 'Segue nosso catálogo!',
        imageUrl: 'https://exemplo.com/catalogo.jpg',
      }),
    ]);

    // A Evolution rejeita o envio da mídia — a resposta NÃO pode morrer junto
    vi.mocked(evolutionApi.sendMediaMessage).mockRejectedValueOnce(
      new Error('Falha ao enviar mídia')
    );

    await handleChatbotIncoming('5511999999999', 'catalogo', 'instancia-teste');

    expect(evolutionApi.sendMediaMessage).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'instancia-teste',
      '5511999999999',
      'Segue nosso catálogo!'
    );
    expect(prisma.chatbotLog.create).toHaveBeenCalledWith({
      data: {
        phone: '5511999999999',
        messageIn: 'catalogo',
        messageOut: 'Segue nosso catálogo!',
        source: 'RULE',
      },
    });
  });

  it('deve acionar IA Gemini se nenhuma regra bater e IA estiver ativada', async () => {
    process.env.GEMINI_API_KEY = 'test-key';

    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce(
      makeChatbotConfig({ aiEnabled: true, aiContext: 'Você é um vendedor.' })
    );

    // Nenhuma regra cadastrada
    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.chatbotLog.findMany).mockResolvedValueOnce([]); // sem histórico anterior

    await handleChatbotIncoming(
      '5511999999999',
      'Olá, tudo bem?',
      'instancia-teste'
    );

    expect(GoogleGenerativeAI).toHaveBeenCalled();
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'instancia-teste',
      '5511999999999',
      'Olá, sou a IA!',
      1500
    );
    expect(prisma.chatbotLog.create).toHaveBeenCalledWith({
      data: {
        phone: '5511999999999',
        messageIn: 'Olá, tudo bem?',
        messageOut: 'Olá, sou a IA!',
        source: 'AI',
      },
    });
  });

  it('deve priorizar a chave de API individual do banco de dados (geminiApiKey) em relação à do servidor', async () => {
    // Configura chave do servidor e chave individual
    process.env.GEMINI_API_KEY = 'global-server-key';

    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce(
      makeChatbotConfig({
        aiEnabled: true,
        aiContext: 'Você é um assistente.',
        geminiApiKey: 'individual-client-key',
      })
    );

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.chatbotLog.findMany).mockResolvedValueOnce([]);

    await handleChatbotIncoming('5511999999999', 'Olá', 'instancia-teste');

    // Verifica se instanciou o GoogleGenerativeAI com a chave individual do banco
    expect(GoogleGenerativeAI).toHaveBeenCalledWith('individual-client-key');
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'instancia-teste',
      '5511999999999',
      'Olá, sou a IA!',
      1500
    );
  });
});
