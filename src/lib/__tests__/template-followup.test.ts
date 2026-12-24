import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TEMPLATE_EVENING_FOLLOWUP_MESSAGE,
  buildTemplateDownloadCheckMessage,
  computeTemplateFollowupAnchorMs,
  processTemplateDownloadCheck,
} from '../template-followup';
import {
  computeNextFeedbackSlotTimestamp,
  getBrtHour,
} from '../trial-feedback-schedule';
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
    sendTextMessage: vi.fn().mockResolvedValue({ key: { id: 'wamid.fup18' } }),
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

describe('template-followup (follow-up das 18h pós-template)', () => {
  // 10:34 BRT (13:34 UTC) do dia 22/12/2026
  const sentAtMorningMs = new Date('2026-12-22T13:34:00.000Z').getTime();
  // 18:15 BRT (21:15 UTC) do dia 22/12/2026
  const insideWindowNow = new Date('2026-12-22T21:15:00.000Z');
  // 14:00 BRT (17:00 UTC) do dia 22/12/2026
  const outsideWindowNow = new Date('2026-12-22T17:00:00.000Z');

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
      businessHoursOnly: true,
      startHour: 8,
      endHour: 18,
    } as never);
    vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValue({
      status: 'CONNECTED',
    } as never);
    vi.mocked(prisma.chatMessage.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.chatbotLog.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.chatbotLog.create).mockResolvedValue({} as never);
  });

  it('monta exatamente o texto de follow-up do Zuxo Player', () => {
    const msg = buildTemplateDownloadCheckMessage();
    expect(msg).toBe(
      'Oi! Tudo bem? 😊 Conseguiu baixar o Zuxo Player?\n\n' +
        'Sei que durante o dia a correria é grande e às vezes acabamos esquecendo! 😂\n\n' +
        'Quando conseguir instalar, me avise aqui que libero seu teste grátis! 📺'
    );
  });

  it('agenda template enviado durante o dia para depois das 18h BRT do mesmo dia', () => {
    const anchorMs = computeTemplateFollowupAnchorMs(
      sentAtMorningMs,
      sentAtMorningMs
    );
    const slotMs = computeNextFeedbackSlotTimestamp({
      nowMs: anchorMs,
      previousSlotMs: null,
      initialJitterMs: 10_000,
    });
    const slotDate = new Date(slotMs);
    expect(getBrtHour(slotDate)).toBe(18);
    expect(slotDate.toISOString()).toBe('2026-12-22T21:00:10.000Z');
  });

  it('agenda template enviado às 17:45 BRT com pelo menos 30 min de espera (18:15 BRT)', () => {
    const sentAt1745 = new Date('2026-12-22T20:45:00.000Z').getTime();
    const anchorMs = computeTemplateFollowupAnchorMs(sentAt1745, sentAt1745);
    const slotMs = computeNextFeedbackSlotTimestamp({
      nowMs: anchorMs,
      previousSlotMs: null,
      initialJitterMs: 5_000,
    });
    expect(new Date(slotMs).toISOString()).toBe('2026-12-22T21:15:05.000Z');
  });

  it('agenda template enviado após 19:15 BRT para as 18h BRT do dia seguinte', () => {
    const sentAt1930 = new Date('2026-12-22T22:30:00.000Z').getTime();
    const anchorMs = computeTemplateFollowupAnchorMs(sentAt1930, sentAt1930);
    const slotMs = computeNextFeedbackSlotTimestamp({
      nowMs: anchorMs,
      previousSlotMs: null,
      initialJitterMs: 5_000,
    });
    expect(new Date(slotMs).toISOString()).toBe('2026-12-23T21:00:05.000Z');
  });

  it('retorna outside_window se executado fora da janela 18h-20h BRT', async () => {
    const result = await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
      },
      outsideWindowNow
    );

    expect(result).toEqual({
      status: 'outside_window',
      reason: 'outside_18h_window',
    });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('envia o follow-up depois das 18h quando o cliente não respondeu após o template (mesmo com endHour=18)', async () => {
    const result = await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
        companyId: 'comp-1',
        templateName: 'Zuxo IPTV',
      },
      insideWindowNow
    );

    expect(result).toEqual({ status: 'sent' });
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'diogo',
      '5583921584537',
      TEMPLATE_EVENING_FOLLOWUP_MESSAGE
    );
    expect(prisma.chatbotLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        phone: '5583921584537',
        source: 'FOLLOWUP_18H',
        messageOut: TEMPLATE_EVENING_FOLLOWUP_MESSAGE,
      }),
    });
  });

  it('não envia se o cliente já mandou mensagem no chat após o template', async () => {
    vi.mocked(prisma.chatMessage.findFirst).mockResolvedValueOnce({
      id: 'msg-in-1',
    } as never);

    const result = await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
      },
      insideWindowNow
    );

    expect(result).toEqual({ status: 'skipped', reason: 'client_replied_db' });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('não envia se há resposta inbound recente registrada no Redis', async () => {
    vi.mocked(redisConnection.get).mockResolvedValueOnce(
      String(sentAtMorningMs + 30_000)
    );

    const result = await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
      },
      insideWindowNow
    );

    expect(result).toEqual({
      status: 'skipped',
      reason: 'client_replied_redis',
    });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('não envia se o atendente respondeu manualmente (chatbot pausado)', async () => {
    vi.mocked(isPhoneChatbotPaused).mockResolvedValueOnce(true);

    const result = await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
      },
      insideWindowNow
    );

    expect(result).toEqual({ status: 'skipped', reason: 'chatbot_paused' });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('não envia se o contato já gerou teste ou é assinante ativo', async () => {
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-1',
    } as never);

    const result = await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
      },
      insideWindowNow
    );

    expect(result).toEqual({
      status: 'skipped',
      reason: 'already_has_trial_or_sub',
    });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('envia o follow-up fixo mesmo quando o agente IA está desabilitado', async () => {
    vi.mocked(resolveChatbotConfig).mockResolvedValueOnce({
      id: 'cfg-1',
      aiEnabled: false,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 22,
    } as never);

    const result = await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
      },
      insideWindowNow
    );

    expect(result).toEqual({ status: 'sent' });
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(1);
  });

  it('reagenda para o próximo dia quando o número usado na conversa está offline', async () => {
    vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValueOnce({
      status: 'DISCONNECTED',
    } as never);

    const result = await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
      },
      insideWindowNow
    );

    expect(result).toEqual({
      status: 'retry_next_day',
      reason: 'instance_disconnected_retry_next_day',
    });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('isola o filtro de telefone/JID com AND ao buscar mensagens recebidas no banco (sem sobrescrever OR)', async () => {
    await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
      },
      insideWindowNow
    );

    const inboundCall = vi.mocked(prisma.chatMessage.findFirst).mock
      .calls[0]?.[0];
    expect(inboundCall?.where).toEqual(
      expect.objectContaining({
        AND: expect.arrayContaining([
          expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ phone: expect.any(Object) }),
              expect.objectContaining({ remoteJid: expect.any(Object) }),
            ]),
          }),
          { fromMe: false },
          expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ createdAt: expect.any(Object) }),
              expect.objectContaining({ timestamp: expect.any(Object) }),
            ]),
          }),
        ]),
      })
    );
  });

  it('bloqueia follow-up ai_trial_pending quando já houve teste gerado nas últimas 48h mesmo expirado', async () => {
    await processTemplateDownloadCheck(
      {
        phone: '5583921584537',
        instanceName: 'diogo',
        templateSentAtMs: sentAtMorningMs,
        source: 'ai_trial_pending',
      },
      insideWindowNow
    );

    const subQuery = vi.mocked(prisma.subscription.findFirst).mock
      .calls[0]?.[0];
    expect(subQuery?.where).toEqual(
      expect.objectContaining({
        OR: expect.arrayContaining([
          expect.objectContaining({
            status: 'trial',
            createdAt: { gte: expect.any(Date) },
          }),
        ]),
      })
    );
  });
});
