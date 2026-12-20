import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TEMPLATE_FOLLOWUP_DELAY_MS,
  buildTemplateDownloadCheckMessage,
  processTemplateDownloadCheck,
} from '../template-followup';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { redisConnection } from '../redis';
import { isPhoneChatbotPaused } from '../chatbot-pause';
import { resolveChatbotConfig } from '../chatbot/company-and-rules';

vi.mock('../prisma', () => ({
  prisma: {
    contact: {
      findMany: vi.fn(),
    },
    whatsAppInstance: {
      findUnique: vi.fn(),
    },
    chatMessage: {
      findFirst: vi.fn(),
    },
    chatbotLog: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    subscription: {
      findFirst: vi.fn(),
    },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({ key: { id: 'wamid.fup1' } }),
  },
}));

vi.mock('../redis', () => ({
  redisConnection: {
    get: vi.fn(),
    set: vi.fn(),
  },
}));

vi.mock('../chatbot-pause', () => ({
  isPhoneChatbotPaused: vi.fn(),
}));

vi.mock('../chatbot/company-and-rules', () => ({
  resolveChatbotConfig: vi.fn(),
}));

vi.mock('../lid-resolver', () => ({
  lidResolver: {
    getLid: vi.fn().mockReturnValue(null),
  },
}));

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe('template-followup (check pós-template de 5 minutos)', () => {
  const sentAtMs = Date.now() - TEMPLATE_FOLLOWUP_DELAY_MS;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(redisConnection.get).mockResolvedValue(null);
    vi.mocked(redisConnection.set).mockResolvedValue('OK');
    vi.mocked(prisma.contact.findMany).mockResolvedValue([
      {
        id: 'c-1',
        name: 'Wendy',
        phone: '5583921584537',
        optOut: false,
        companyId: 'comp-1',
      } as never,
    ]);
    vi.mocked(isPhoneChatbotPaused).mockResolvedValue(false);
    vi.mocked(resolveChatbotConfig).mockResolvedValue({
      id: 'cfg-1',
      aiEnabled: true,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 22,
    } as never);
    vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValue({
      status: 'CONNECTED',
    } as never);
    vi.mocked(prisma.chatMessage.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.chatbotLog.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.chatbotLog.create).mockResolvedValue({} as never);
  });

  it('monta mensagem perguntando se conseguiu baixar e, se não, onde está tentando baixar', () => {
    const withName = buildTemplateDownloadCheckMessage('Wendy Silva');
    expect(withName).toContain('Oi, Wendy!');
    expect(withName.toLowerCase()).toContain('conseguiu baixar');
    expect(withName.toLowerCase()).toContain('onde você tá tentando baixar');

    const withoutName = buildTemplateDownloadCheckMessage('+5583921584537');
    expect(withoutName).toContain('Oi! Conseguiu baixar');
  });

  it('envia o check de 5 minutos quando o cliente não mandou nenhuma mensagem após o template', async () => {
    const result = await processTemplateDownloadCheck({
      phone: '5583921584537',
      instanceName: 'diogo',
      templateSentAtMs: sentAtMs,
      companyId: 'comp-1',
      templateName: 'Zuxo IPTV',
    });

    expect(result).toEqual({ status: 'sent' });
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'diogo',
      '5583921584537',
      expect.stringContaining('Conseguiu baixar o aplicativo?')
    );
    expect(prisma.chatbotLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        phone: '5583921584537',
        source: 'FOLLOWUP_5M',
      }),
    });
  });

  it('não envia se o cliente já mandou mensagem no chat após o template', async () => {
    vi.mocked(prisma.chatMessage.findFirst).mockResolvedValueOnce({
      id: 'msg-in-1',
    } as never);

    const result = await processTemplateDownloadCheck({
      phone: '5583921584537',
      instanceName: 'diogo',
      templateSentAtMs: sentAtMs,
    });

    expect(result).toEqual({ status: 'skipped', reason: 'client_replied_db' });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('não envia se há resposta inbound recente registrada no Redis', async () => {
    vi.mocked(redisConnection.get).mockResolvedValueOnce(
      String(sentAtMs + 30_000)
    );

    const result = await processTemplateDownloadCheck({
      phone: '5583921584537',
      instanceName: 'diogo',
      templateSentAtMs: sentAtMs,
    });

    expect(result).toEqual({
      status: 'skipped',
      reason: 'client_replied_redis',
    });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('não envia se o atendente respondeu manualmente (chatbot pausado)', async () => {
    vi.mocked(isPhoneChatbotPaused).mockResolvedValueOnce(true);

    const result = await processTemplateDownloadCheck({
      phone: '5583921584537',
      instanceName: 'diogo',
      templateSentAtMs: sentAtMs,
    });

    expect(result).toEqual({ status: 'skipped', reason: 'chatbot_paused' });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('não envia se o contato já gerou teste ou é assinante ativo', async () => {
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-1',
    } as never);

    const result = await processTemplateDownloadCheck({
      phone: '5583921584537',
      instanceName: 'diogo',
      templateSentAtMs: sentAtMs,
    });

    expect(result).toEqual({
      status: 'skipped',
      reason: 'already_has_trial_or_sub',
    });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('não envia se o agente IA está desabilitado para a instância/empresa', async () => {
    vi.mocked(resolveChatbotConfig).mockResolvedValueOnce({
      id: 'cfg-1',
      aiEnabled: false,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 22,
    } as never);

    const result = await processTemplateDownloadCheck({
      phone: '5583921584537',
      instanceName: 'diogo',
      templateSentAtMs: sentAtMs,
    });

    expect(result).toEqual({ status: 'skipped', reason: 'ai_disabled' });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });
});
