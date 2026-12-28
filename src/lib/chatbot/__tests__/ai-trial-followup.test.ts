import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runChatbotAiResponse } from '../ai-response-pipeline';
import { evolutionApi } from '../../evolution';
import { callLunaChatCompletions, isLunaProvider } from '../../luna-ai';
import { createTrialForLead } from '../../sigma-agent';
import { prisma } from '../../prisma';
import { ZUXO_TRIAL_FOLLOWUP_MESSAGES } from '../../trial-dispatch';
import { makeChatbotConfig } from '../../__tests__/chatbot-test-fixtures';
import {
  cancelTemplateDownloadCheck,
  queueTemplateDownloadCheck,
} from '../../template-followup-queue';

vi.mock('../../chatbot-memory', () => ({
  getContactMemory: vi.fn().mockResolvedValue(null),
  formatMemoryForPrompt: vi.fn().mockReturnValue(''),
  extractAndUpdateMemoryAsync: vi.fn(),
  splitMessageIntoNaturalParts: vi.fn((text: string) => [text]),
  summarizeOlderHistory: vi.fn().mockResolvedValue(''),
}));

vi.mock('../../prisma', () => ({
  prisma: {
    subscription: { findFirst: vi.fn().mockResolvedValue(null) },
    chatbotLog: {
      create: vi.fn().mockResolvedValue({}),
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

vi.mock('../../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({ key: { id: 'msg-1' } }),
    sendMediaMessage: vi.fn().mockResolvedValue({}),
    findMessages: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../../luna-ai', () => ({
  isLunaProvider: vi.fn().mockReturnValue(true),
  callLunaChatCompletions: vi.fn(),
}));

vi.mock('../../sigma-agent', () => ({
  createTrialForLead: vi.fn(),
  checkCustomerExpiry: vi.fn(),
  resyncCustomer: vi.fn(),
}));

vi.mock('../cooldown-and-debounce', () => ({
  markResponded: vi.fn(),
}));

vi.mock('../media-understanding', () => ({
  collectAiImageParts: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../chatbot-pause', () => ({
  isPhoneChatbotPaused: vi.fn().mockResolvedValue(false),
}));

vi.mock('../../chat-store', () => ({
  getLocalMessages: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../template-followup-queue', () => ({
  queueTemplateDownloadCheck: vi.fn().mockResolvedValue(undefined),
  cancelTemplateDownloadCheck: vi.fn().mockResolvedValue(undefined),
}));

describe('runChatbotAiResponse - Zuxo trial follow-up', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isLunaProvider).mockReturnValue(true);
  });

  it('envia as duas mensagens complementares do Zuxo Player após liberar o teste grátis', async () => {
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Perfeito! Já vou liberar seu teste grátis pelo Zuxo Player 😊 [[SIGMA_ACTION:CREATE_TRIAL:zuxo]]'
    );
    vi.mocked(createTrialForLead).mockResolvedValueOnce({
      success: true,
      message:
        '✅ *Seu teste grátis está liberado!*\n\n*Preencha o ZUXO Player conforme abaixo:*\n*Código:* slim\n*Usuário:* 143347647\n*Senha:* 782717634',
      data: {
        appKey: 'zuxo',
        serverCode: 'slim',
        username: '143347647',
        password: '782717634',
        hideDns: true,
        copyButtons: [
          {
            type: 'copy',
            displayText: 'Copiar Código',
            copyCode: 'slim',
            id: 'copy_code',
          },
        ],
      },
    });

    await runChatbotAiResponse({
      phone: '558699573256',
      text: 'Baixei',
      instanceName: 'cineon',
      contactName: 'Caio',
      company: null,
      config: makeChatbotConfig({ aiEnabled: true }),
      apiKey: 'test-key',
    });

    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(4);
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      1,
      'cineon',
      '558699573256',
      'Perfeito! Já vou liberar seu teste grátis pelo Zuxo Player 😊',
      expect.any(Number)
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      2,
      'cineon',
      '558699573256',
      '✅ *Seu teste grátis está liberado!*\n\n*Preencha o ZUXO Player conforme abaixo:*\n*Código:* slim\n*Usuário:* 143347647\n*Senha:* 782717634',
      undefined
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      3,
      'cineon',
      '558699573256',
      ZUXO_TRIAL_FOLLOWUP_MESSAGES[0],
      expect.any(Number)
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      4,
      'cineon',
      '558699573256',
      ZUXO_TRIAL_FOLLOWUP_MESSAGES[1],
      expect.any(Number)
    );
    expect(prisma.chatbotLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        messageOut: expect.stringContaining(ZUXO_TRIAL_FOLLOWUP_MESSAGES[0]),
      }),
    });
  });

  it('instrui a IA a não perguntar se conseguiu entrar ao receber reação positiva após o teste', async () => {
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Por nada! Qualquer dúvida é só chamar 😊'
    );

    await runChatbotAiResponse({
      phone: '558699573256',
      text: '👍🏻',
      instanceName: 'cineon',
      contactName: 'Caio',
      company: null,
      config: makeChatbotConfig({ aiEnabled: true }),
      apiKey: 'test-key',
    });

    const promptArg = vi.mocked(callLunaChatCompletions).mock.calls[0][1][0]
      .content as string;
    expect(promptArg).toContain(
      'NÃO pergunte se ele já conseguiu entrar ou assistir!'
    );
  });

  it('envia imagem de abertura com o texto do template como legenda quando recebe SEND_MEDIA:welcome', async () => {
    const templateText =
      '📺 *Você já conhece o Zuxo Player?*\n\nO *Cine On*, em parceria com o Zuxo Player, traz uma nova experiência!';
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      `${templateText} [[SIGMA_ACTION:SEND_MEDIA:welcome]]`
    );

    await runChatbotAiResponse({
      phone: '558699573256',
      text: 'Olá! Quero testar os canais da Cine On.',
      instanceName: 'cineon',
      contactName: 'Daniel',
      company: null,
      config: {
        ...makeChatbotConfig({ aiEnabled: true }),
        agentMedia: JSON.stringify({
          welcomeImageUrl: '/api/uploads/welcome.webp',
        }),
      },
      apiKey: 'test-key',
    });

    expect(evolutionApi.sendMediaMessage).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendMediaMessage).toHaveBeenCalledWith(
      'cineon',
      '558699573256',
      '/api/uploads/welcome.webp',
      'image',
      templateText
    );
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('faz fallback para envio em texto se a imagem de abertura falhar', async () => {
    const templateText =
      '📺 *Você já conhece o Zuxo Player?*\n\nO *Cine On*, em parceria com o Zuxo Player!';
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      `${templateText} [[SIGMA_ACTION:SEND_MEDIA:welcome]]`
    );
    vi.mocked(evolutionApi.sendMediaMessage).mockRejectedValueOnce(
      new Error('Falha de upload')
    );

    await runChatbotAiResponse({
      phone: '558699573256',
      text: 'Oi',
      instanceName: 'cineon',
      contactName: 'Daniel',
      company: null,
      config: {
        ...makeChatbotConfig({ aiEnabled: true }),
        agentMedia: JSON.stringify({
          welcomeImageUrl: '/api/uploads/welcome.webp',
        }),
      },
      apiKey: 'test-key',
    });

    expect(evolutionApi.sendMediaMessage).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'cineon',
      '558699573256',
      templateText,
      expect.any(Number)
    );
  });

  it('agenda follow-up das 18h quando cliente pede teste e IA orienta baixar o Zuxo Player sem gerar teste', async () => {
    const templateText =
      '📺 *Você já conhece o Zuxo Player?*\n\nBasta baixar o Zuxo Player e me avisar aqui. Vou liberar seu teste!';
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      `${templateText} [[SIGMA_ACTION:SEND_MEDIA:welcome]]`
    );

    await runChatbotAiResponse({
      phone: '558699573256',
      text: 'Olá! Quero testar os canais da Cine On.',
      instanceName: 'cineon',
      contactName: 'Daniel',
      company: null,
      config: makeChatbotConfig({ aiEnabled: true }),
      apiKey: 'test-key',
    });

    expect(queueTemplateDownloadCheck).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '558699573256',
        instanceName: 'cineon',
        source: 'ai_trial_pending',
      })
    );
    expect(cancelTemplateDownloadCheck).not.toHaveBeenCalled();
  });

  it('cancela follow-up das 18h quando a IA gera o teste grátis para o cliente', async () => {
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Perfeito! Já vou liberar seu teste grátis pelo Zuxo Player 😊 [[SIGMA_ACTION:CREATE_TRIAL:zuxo]]'
    );
    vi.mocked(createTrialForLead).mockResolvedValueOnce({
      success: true,
      message: '✅ Teste liberado',
      data: { appKey: 'zuxo', username: 'u1', password: 'p1', copyButtons: [] },
    });

    await runChatbotAiResponse({
      phone: '558699573256',
      text: 'Baixei',
      instanceName: 'cineon',
      contactName: 'Caio',
      company: null,
      config: makeChatbotConfig({ aiEnabled: true }),
      apiKey: 'test-key',
    });

    expect(cancelTemplateDownloadCheck).toHaveBeenCalledWith('558699573256', {
      recordInbound: false,
    });
    expect(queueTemplateDownloadCheck).not.toHaveBeenCalled();
  });

  it('não agenda follow-up das 18h quando cliente já possui teste recente ou assinatura ativa', async () => {
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-existing',
    } as never);
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Pode baixar o Zuxo Player e me avisar quando terminar!'
    );

    await runChatbotAiResponse({
      phone: '558699573256',
      text: 'Quero testar de novo',
      instanceName: 'cineon',
      contactName: 'Caio',
      company: null,
      config: makeChatbotConfig({ aiEnabled: true }),
      apiKey: 'test-key',
    });

    expect(queueTemplateDownloadCheck).not.toHaveBeenCalled();
  });

  it('envia tutorial, ícone e vídeo do Media Station X automaticamente ao gerar teste de msx mesmo sem SEND_MEDIA:msx', async () => {
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Perfeito, vou liberar seu teste agora! 😊 [[SIGMA_ACTION:CREATE_TRIAL:msx]]'
    );
    const msxTutorialText =
      '1️⃣ Abra a loja da TV, pesquise *Media Station X*\n2️⃣ Vá em Settings → Start Parameter → Setup e digite msx-view.com';
    const trialMessage =
      '✅ *Seu teste grátis está liberado!*\n\n*Preencha o ZUXO Player conforme abaixo:*\n*Código:* slim\n*Usuário:* 674134287\n*Senha:* 587472559';

    vi.mocked(createTrialForLead).mockResolvedValueOnce({
      success: true,
      message: trialMessage,
      data: {
        appKey: 'msx',
        serverCode: 'slim',
        username: '674134287',
        password: '587472559',
        hideDns: true,
        copyButtons: [
          {
            type: 'copy',
            displayText: 'Copiar Código',
            copyCode: 'slim',
            id: 'copy_code',
          },
        ],
      },
    });

    await runChatbotAiResponse({
      phone: '5516982446894',
      text: 'Eu baixei o Media station x',
      instanceName: 'cineon',
      contactName: 'Kennedy',
      company: null,
      config: {
        ...makeChatbotConfig({ aiEnabled: true }),
        agentMedia: JSON.stringify({
          msxTutorialText,
          msxIconUrl: '/api/uploads/msx-icon.webp',
          msxVideoUrl: '/api/uploads/msx-tutorial.mp4',
        }),
      },
      apiKey: 'test-key',
    });

    const promptArg = vi.mocked(callLunaChatCompletions).mock.calls[0][1][0]
      .content as string;
    expect(promptArg).toContain('msx-view.com');

    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(3);
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      1,
      'cineon',
      '5516982446894',
      'Perfeito, vou liberar seu teste agora! 😊',
      expect.any(Number)
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      2,
      'cineon',
      '5516982446894',
      msxTutorialText
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      3,
      'cineon',
      '5516982446894',
      trialMessage,
      undefined
    );

    expect(evolutionApi.sendMediaMessage).toHaveBeenCalledTimes(2);
    expect(evolutionApi.sendMediaMessage).toHaveBeenNthCalledWith(
      1,
      'cineon',
      '5516982446894',
      '/api/uploads/msx-icon.webp',
      'image'
    );
    expect(evolutionApi.sendMediaMessage).toHaveBeenNthCalledWith(
      2,
      'cineon',
      '5516982446894',
      '/api/uploads/msx-tutorial.mp4',
      'video'
    );

    expect(prisma.chatbotLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        messageOut: expect.stringContaining(msxTutorialText),
      }),
    });
  });
});
