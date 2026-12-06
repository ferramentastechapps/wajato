import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleChatbotIncoming, handleChatbotIncomingDebounced, _resetRateLimits, _setDebounceMs, setChatbotCooldown, isPhoneInCampaignCooldown } from '../chatbot-processor';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { isWithinBusinessHours } from '../warmup-schedule';
import { GoogleGenerativeAI } from '@google/generative-ai';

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
    GoogleGenerativeAI: vi.fn().mockImplementation(function (this: any) {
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
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce({
      id: 'global',
      companyId: null,
      aiEnabled: false,
      aiContext: '',
      flowScript: null, trialPanelConfig: null, agentMedia: null, ownerAlertPhone: null, aiModel: null,
      geminiApiKey: null,
      businessHoursOnly: true,
      startHour: 8,
      endHour: 18,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(isWithinBusinessHours).mockReturnValueOnce(false);

    await handleChatbotIncoming('5511999999999', 'Olá', 'instancia-teste');

    expect(isWithinBusinessHours).toHaveBeenCalledWith(8, 18);
    expect(prisma.chatbotRule.findMany).not.toHaveBeenCalled();
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('deve responder e logar baseado em uma regra EXACT de palavra-chave', async () => {
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce({
      id: 'global',
      companyId: null,
      aiEnabled: false,
      aiContext: '',
      flowScript: null, trialPanelConfig: null, agentMedia: null, ownerAlertPhone: null, aiModel: null,
      geminiApiKey: null,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    
    // Regra cadastrada para "ajuda"
    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([
      {
        id: 'rule-1',
        trigger: 'ajuda',
        matchType: 'EXACT',
        response: 'Como posso te ajudar?',
        imageUrl: null,
        isActive: true,
        priority: 0,
        category: null,
        action: 'REPLY',
        autoTags: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    await handleChatbotIncoming('5511999999999', 'ajuda', 'instancia-teste');

    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith('instancia-teste', '5511999999999', 'Como posso te ajudar?');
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
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce({
      id: 'global',
      companyId: null,
      aiEnabled: false,
      aiContext: '',
      flowScript: null, trialPanelConfig: null, agentMedia: null, ownerAlertPhone: null, aiModel: null,
      geminiApiKey: null,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([
      {
        id: 'rule-2',
        trigger: 'preço',
        matchType: 'CONTAINS',
        response: 'Nossos planos começam em R$99.',
        imageUrl: null,
        isActive: true,
        priority: 0,
        category: null,
        action: 'REPLY',
        autoTags: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    await handleChatbotIncoming('5511999999999', 'Qual o preço dos planos?', 'instancia-teste');

    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith('instancia-teste', '5511999999999', 'Nossos planos começam em R$99.');
  });

  it('deve enviar a resposta da regra como mídia com legenda quando a regra tem imagem', async () => {
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce({
      id: 'global',
      companyId: null,
      aiEnabled: false,
      aiContext: '',
      flowScript: null, trialPanelConfig: null, agentMedia: null, ownerAlertPhone: null, aiModel: null,
      geminiApiKey: null,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([
      {
        id: 'rule-img',
        trigger: 'catalogo',
        matchType: 'EXACT',
        response: 'Segue nosso catálogo!',
        imageUrl: 'https://exemplo.com/catalogo.jpg',
        isActive: true,
        priority: 0,
        category: null,
        action: 'REPLY',
        autoTags: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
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
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce({
      id: 'global',
      companyId: null,
      aiEnabled: false,
      aiContext: '',
      flowScript: null, trialPanelConfig: null, agentMedia: null, ownerAlertPhone: null, aiModel: null,
      geminiApiKey: null,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([
      {
        id: 'rule-img-fail',
        trigger: 'catalogo',
        matchType: 'EXACT',
        response: 'Segue nosso catálogo!',
        imageUrl: 'https://exemplo.com/catalogo.jpg',
        isActive: true,
        priority: 0,
        category: null,
        action: 'REPLY',
        autoTags: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    // A Evolution rejeita o envio da mídia — a resposta NÃO pode morrer junto
    vi.mocked(evolutionApi.sendMediaMessage).mockRejectedValueOnce(new Error('Falha ao enviar mídia'));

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

    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce({
      id: 'global',
      companyId: null,
      aiEnabled: true,
      aiContext: 'Você é um vendedor.',
      flowScript: null, trialPanelConfig: null, agentMedia: null, ownerAlertPhone: null, aiModel: null,
      geminiApiKey: null,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Nenhuma regra cadastrada
    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.chatbotLog.findMany).mockResolvedValueOnce([]); // sem histórico anterior

    await handleChatbotIncoming('5511999999999', 'Olá, tudo bem?', 'instancia-teste');

    expect(GoogleGenerativeAI).toHaveBeenCalled();
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith('instancia-teste', '5511999999999', 'Olá, sou a IA!', 1500);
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

    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValueOnce({
      id: 'global',
      companyId: null,
      aiEnabled: true,
      aiContext: 'Você é um assistente.',
      flowScript: null, trialPanelConfig: null, agentMedia: null, ownerAlertPhone: null, aiModel: null,
      geminiApiKey: 'individual-client-key',
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.chatbotLog.findMany).mockResolvedValueOnce([]);

    await handleChatbotIncoming('5511999999999', 'Olá', 'instancia-teste');

    // Verifica se instanciou o GoogleGenerativeAI com a chave individual do banco
    expect(GoogleGenerativeAI).toHaveBeenCalledWith('individual-client-key');
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith('instancia-teste', '5511999999999', 'Olá, sou a IA!', 1500);
  });

  it('deve suprimir o chatbot quando o contato estiver no período de cooldown pós-gancho', async () => {
    // Ativa o cooldown para o número
    await setChatbotCooldown('5511988887777', 90);

    // Envia mensagem durante o período de cooldown
    await handleChatbotIncoming('5511988887777', 'Quem é você?', 'instancia-teste');

    // Chatbot não deve enviar nada nem consultar regras/IA
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
    expect(prisma.chatbotLog.create).not.toHaveBeenCalled();
  });

  it('deve identificar cooldown ativo via MessageLog no banco de dados', async () => {
    // Simula log de gancho respondido há 10 segundos
    vi.mocked(prisma.messageLog.findFirst).mockResolvedValueOnce({
      id: 'log-123',
    } as any);

    const inCooldown = await isPhoneInCampaignCooldown('5511977776666');
    expect(inCooldown).toBe(true);
  });

  it('deve responder a mensagem que chega enquanto outra resposta está em andamento (caso Kaua)', async () => {
    // Config: IA desligada, sem restrição de horário
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValue({
      id: 'global',
      companyId: null,
      aiEnabled: false,
      aiContext: '',
      flowScript: null, trialPanelConfig: null, agentMedia: null, ownerAlertPhone: null, aiModel: null,
      geminiApiKey: null,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    // Regras para as duas mensagens
    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValue([
      {
        id: 'rule-1', trigger: 'ajuda', matchType: 'EXACT', response: 'Como posso te ajudar?',
        imageUrl: null, isActive: true, priority: 0, category: null, action: 'REPLY', autoTags: [],
        createdAt: new Date(), updatedAt: new Date(),
      },
      {
        id: 'rule-2', trigger: 'oi', matchType: 'EXACT', response: 'Oi! Tudo bem?',
        imageUrl: null, isActive: true, priority: 0, category: null, action: 'REPLY', autoTags: [],
        createdAt: new Date(), updatedAt: new Date(),
      },
    ] as any);

    // 1º envio lento (simula o agente digitando/enviando a 1ª resposta)
    vi.mocked(evolutionApi.sendTextMessage).mockImplementationOnce(async () => {
      await new Promise((r) => setTimeout(r, 1500));
      return {};
    });

    // 1ª mensagem entra em processamento; a 2ª chega no meio (igual ao Kaua)
    const p1 = handleChatbotIncoming('5511988887777', 'ajuda', 'instancia-teste');
    await new Promise((r) => setTimeout(r, 300));
    const p2 = handleChatbotIncoming('5511988887777', 'oi', 'instancia-teste');
    await Promise.all([p1, p2]);

    // Antes do fix, a 2ª mensagem era descartada (só 1 envio). Agora as duas saem.
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(2);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith('instancia-teste', '5511988887777', 'Como posso te ajudar?');
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith('instancia-teste', '5511988887777', 'Oi! Tudo bem?');
  }, 15000);

  it('deve agrupar mensagens picadas e responder uma vez só após o silêncio (debounce)', async () => {
    // Config: IA desligada, sem restrição de horário
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValue({
      id: 'global',
      companyId: null,
      aiEnabled: false,
      aiContext: '',
      flowScript: null, trialPanelConfig: null, agentMedia: null, ownerAlertPhone: null, aiModel: null,
      geminiApiKey: null,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValue([
      {
        id: 'rule-tv', trigger: 'televisão', matchType: 'CONTAINS', response: 'Pega sim! Na TV é pelo app Zuxo.',
        imageUrl: null, isActive: true, priority: 0, category: null, action: 'REPLY', autoTags: [],
        createdAt: new Date(), updatedAt: new Date(),
      },
    ] as any);

    _setDebounceMs(200);
    try {
      // Rajada do cliente: 2 mensagens seguidas, a 2ª reinicia a contagem
      handleChatbotIncomingDebounced('5511988887777', 'Me explica como é', 'instancia-teste');
      await new Promise((r) => setTimeout(r, 100));
      handleChatbotIncomingDebounced('5511988887777', 'Pega em televisão?', 'instancia-teste');

      // Dentro da janela de silêncio, nada é respondido ainda
      await new Promise((r) => setTimeout(r, 100));
      expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();

      // Janela fechou: processa uma vez só, com a última mensagem da rajada
      await new Promise((r) => setTimeout(r, 600));
      expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(1);
      expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith('instancia-teste', '5511988887777', 'Pega sim! Na TV é pelo app Zuxo.');
    } finally {
      _setDebounceMs(45_000);
    }
  }, 15000);
});
