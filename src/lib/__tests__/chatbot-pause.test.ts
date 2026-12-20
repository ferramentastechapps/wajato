import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  MANUAL_CHATBOT_PAUSE_MS,
  handleOutgoingManualPauseFromWebhook,
  isPhoneChatbotPaused,
  pauseChatbotForPhone,
  resolveTargetPhoneFromJid,
  unpauseChatbotForPhone,
} from '../chatbot-pause';
import { prisma } from '../prisma';
import { sentMessagesCache } from '../sent-messages-cache';
import { lidResolver } from '../lid-resolver';

vi.mock('../prisma', () => ({
  prisma: {
    contact: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      upsert: vi.fn(),
    },
  },
}));

vi.mock('../sent-messages-cache', () => ({
  sentMessagesCache: {
    has: vi.fn(),
    add: vi.fn(),
    delete: vi.fn(),
    hasPendingSend: vi.fn(),
  },
}));

vi.mock('../lid-resolver', () => ({
  lidResolver: {
    getPhone: vi.fn(),
  },
}));

vi.mock('../chatbot/cooldown-and-debounce', () => ({
  cancelDebouncedMessages: vi.fn(),
}));

describe('chatbot-pause', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.contact.findMany).mockResolvedValue([]);
    vi.mocked(prisma.contact.updateMany).mockResolvedValue({ count: 0 });
    vi.mocked(prisma.contact.upsert).mockResolvedValue({} as never);
    vi.mocked(sentMessagesCache.has).mockResolvedValue(false);
    vi.mocked(sentMessagesCache.hasPendingSend).mockResolvedValue(false);
    vi.mocked(lidResolver.getPhone).mockReturnValue(null);
  });

  it('resolveTargetPhoneFromJid limpa sufixo multi-device e resolve altJid/@lid, ignorando grupos', () => {
    expect(
      resolveTargetPhoneFromJid({
        remoteJid: '5511999998888:12@s.whatsapp.net',
      })
    ).toBe('5511999998888');

    expect(
      resolveTargetPhoneFromJid({
        remoteJid: '123456789:0@lid',
        altJid: '5541987654321@s.whatsapp.net',
      })
    ).toBe('5541987654321');

    vi.mocked(lidResolver.getPhone).mockReturnValueOnce('554388246012');
    expect(
      resolveTargetPhoneFromJid({
        remoteJid: '9988776655@lid',
      })
    ).toBe('554388246012');

    expect(
      resolveTargetPhoneFromJid({ remoteJid: '120363012345@g.us' })
    ).toBeNull();
    expect(
      resolveTargetPhoneFromJid({ remoteJid: 'status@broadcast' })
    ).toBeNull();
  });

  it('pauseChatbotForPhone pausa todas as variantes brasileiras existentes por 30 minutos', async () => {
    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([
      { id: 'c-1' } as never,
      { id: 'c-2' } as never,
    ]);

    const before = Date.now();
    const pausedUntil = await pauseChatbotForPhone('554388246012');

    expect(pausedUntil).toBeInstanceOf(Date);
    const diff = (pausedUntil as Date).getTime() - before;
    expect(diff).toBeGreaterThanOrEqual(MANUAL_CHATBOT_PAUSE_MS - 1000);
    expect(diff).toBeLessThanOrEqual(MANUAL_CHATBOT_PAUSE_MS + 5000);

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        phone: {
          in: expect.arrayContaining([
            '554388246012',
            '4388246012',
            '5543988246012',
            '43988246012',
          ]),
        },
      },
      select: { id: true },
    });
    expect(prisma.contact.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['c-1', 'c-2'] } },
      data: { chatbotPausedUntil: pausedUntil },
    });
    expect(prisma.contact.upsert).not.toHaveBeenCalled();
  });

  it('pauseChatbotForPhone cria contato via upsert quando não existe registro prévio', async () => {
    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]);

    const pausedUntil = await pauseChatbotForPhone('5511999998888');

    expect(pausedUntil).toBeInstanceOf(Date);
    expect(prisma.contact.upsert).toHaveBeenCalledWith({
      where: { phone: '5511999998888' },
      update: { chatbotPausedUntil: pausedUntil },
      create: {
        phone: '5511999998888',
        name: '+5511999998888',
        chatbotPausedUntil: pausedUntil,
      },
    });
  });

  it('handleOutgoingManualPauseFromWebhook pausa quando mensagem foi enviada manualmente no WhatsApp', async () => {
    vi.mocked(sentMessagesCache.has).mockResolvedValueOnce(false);
    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([
      { id: 'c-1' } as never,
    ]);

    const pausedUntil = await handleOutgoingManualPauseFromWebhook({
      remoteJid: '554388246012@s.whatsapp.net',
      incomingMessageId: 'msg-manual-whatsapp',
    });

    expect(pausedUntil).toBeInstanceOf(Date);
    expect(prisma.contact.updateMany).toHaveBeenCalledTimes(1);
    expect(sentMessagesCache.delete).not.toHaveBeenCalled();
  });

  it('handleOutgoingManualPauseFromWebhook NÃO pausa quando mensagem foi disparada automaticamente pelo sistema', async () => {
    vi.mocked(sentMessagesCache.has).mockResolvedValueOnce(true);

    const pausedUntil = await handleOutgoingManualPauseFromWebhook({
      remoteJid: '554388246012@s.whatsapp.net',
      incomingMessageId: 'msg-auto-ai',
    });

    expect(pausedUntil).toBeNull();
    expect(prisma.contact.updateMany).not.toHaveBeenCalled();
    expect(prisma.contact.upsert).not.toHaveBeenCalled();
    expect(sentMessagesCache.delete).not.toHaveBeenCalled();
  });

  it('isPhoneChatbotPaused reconhece pausa salva em variante do número', async () => {
    const future = new Date(Date.now() + 10 * 60 * 1000);
    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([
      { chatbotPausedUntil: future } as never,
    ]);

    expect(await isPhoneChatbotPaused('5543988246012')).toBe(true);

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([
      { chatbotPausedUntil: new Date(Date.now() - 1000) } as never,
    ]);

    expect(await isPhoneChatbotPaused('5543988246012')).toBe(false);
  });

  it('handleOutgoingManualPauseFromWebhook NÃO pausa quando webhook chega antes de registerSentMessage (hasPendingSend)', async () => {
    vi.mocked(sentMessagesCache.has).mockResolvedValueOnce(false);
    vi.mocked(sentMessagesCache.hasPendingSend).mockResolvedValueOnce(true);

    const pausedUntil = await handleOutgoingManualPauseFromWebhook({
      remoteJid: '5583921584537@s.whatsapp.net',
      incomingMessageId: 'msg-race-1',
      messageText: 'Template de boas-vindas',
    });

    expect(pausedUntil).toBeNull();
    expect(prisma.contact.updateMany).not.toHaveBeenCalled();
    expect(prisma.contact.upsert).not.toHaveBeenCalled();
  });

  it('unpauseChatbotForPhone limpa chatbotPausedUntil nas variantes do número', async () => {
    await unpauseChatbotForPhone('5583921584537');

    expect(prisma.contact.updateMany).toHaveBeenCalledWith({
      where: {
        phone: { in: expect.arrayContaining(['5583921584537']) },
      },
      data: { chatbotPausedUntil: null },
    });
  });
});
