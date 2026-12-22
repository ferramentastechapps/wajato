import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TRIAL_FEEDBACK_MESSAGE,
  buildTrialFeedbackMessage,
} from '../trial-alerts-messages';
import {
  computeNextFeedbackSlotTimestamp,
  getBrtHour,
  getEarliestTrialFeedbackTimeMs,
  getNextFeedbackWindowStartMs,
  isWithinTrialFeedbackWindow,
} from '../trial-feedback-schedule';
import {
  enqueuePendingTrialFeedbacks,
  pickTrialFeedbackInstance,
  processTrialFeedbackSubscription,
} from '../trial-feedback';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { queueTrialFeedbackJob } from '../trial-feedback-queue';

vi.mock('../prisma', () => ({
  prisma: {
    subscription: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    contact: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    whatsAppInstance: {
      findMany: vi.fn(),
    },
    chatMessage: {
      findFirst: vi.fn(),
    },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn(),
  },
}));

vi.mock('../trial-feedback-queue', () => ({
  queueTrialFeedbackJob: vi.fn(),
}));

describe('trial-feedback message and BRT 18h-20h schedule', () => {
  it('gera a saudação de boa noite com o nome e a mensagem de feedback pós-teste', () => {
    const withName = buildTrialFeedbackMessage('Luiz Silva');
    expect(withName.startsWith('Boa noite, Luiz! Tudo bem? 😊\n\n')).toBe(true);
    expect(withName).toContain(TRIAL_FEEDBACK_MESSAGE);

    const withoutName = buildTrialFeedbackMessage(null);
    expect(withoutName.startsWith('Boa noite! Tudo bem? 😊\n\n')).toBe(true);

    const withNumericName = buildTrialFeedbackMessage('+5511999999999');
    expect(withNumericName.startsWith('Boa noite! Tudo bem? 😊\n\n')).toBe(
      true
    );
    expect(withNumericName).not.toContain('+5511999999999');

    expect(withName).toContain('Conseguiu aproveitar nosso período de teste?');
    expect(withName).toContain('Gostou dos conteúdos?');
    expect(withName).toContain(
      'o que faltou para você continuar utilizando o aplicativo'
    );
    expect(withName).toContain(
      'posso te ajudar a continuar aproveitando todos os conteúdos! 😉'
    );
  });

  it('valida janela estrita entre 18h e 20h BRT', () => {
    expect(getBrtHour(new Date('2026-12-18T20:59:59.000Z'))).toBe(17);
    expect(
      isWithinTrialFeedbackWindow(new Date('2026-12-18T20:59:59.000Z'))
    ).toBe(false);

    expect(
      isWithinTrialFeedbackWindow(new Date('2026-12-18T21:00:00.000Z'))
    ).toBe(true); // 18:00 BRT
    expect(
      isWithinTrialFeedbackWindow(new Date('2026-12-18T22:59:59.000Z'))
    ).toBe(true); // 19:59:59 BRT

    expect(
      isWithinTrialFeedbackWindow(new Date('2026-12-18T23:00:00.000Z'))
    ).toBe(false); // 20:00 BRT
  });

  it('calcula o próximo início de janela (18h hoje ou 18h amanhã)', () => {
    // 14:15 BRT -> hoje 18:00 BRT (21:00Z)
    expect(
      getNextFeedbackWindowStartMs(new Date('2026-12-18T17:15:00.000Z'))
    ).toBe(new Date('2026-12-18T21:00:00.000Z').getTime());

    // 18:30 BRT -> imediato
    const inside = new Date('2026-12-18T21:30:00.000Z');
    expect(getNextFeedbackWindowStartMs(inside)).toBe(inside.getTime());

    // 20:05 BRT -> amanhã 18:00 BRT
    expect(
      getNextFeedbackWindowStartMs(new Date('2026-12-18T23:05:00.000Z'))
    ).toBe(new Date('2026-12-19T21:00:00.000Z').getTime());
  });

  it('espaça clientes na fila e pula para 18h do próximo dia se passar das 20h BRT', () => {
    const start18h = new Date('2026-12-18T21:00:00.000Z').getTime();
    const slot1 = computeNextFeedbackSlotTimestamp({
      nowMs: start18h,
      previousSlotMs: null,
      spacingMs: 60_000,
      initialJitterMs: 5_000,
    });
    const slot2 = computeNextFeedbackSlotTimestamp({
      nowMs: start18h,
      previousSlotMs: slot1,
      spacingMs: 60_000,
      initialJitterMs: 5_000,
    });

    expect(slot1).toBe(start18h + 5_000);
    expect(slot2).toBe(start18h + 65_000);

    // Perto das 19:59:30 BRT + 60s -> passa das 20h, deve ir para amanhã 18:00 BRT
    const nearEnd = new Date('2026-12-18T22:59:30.000Z').getTime();
    const rolledOver = computeNextFeedbackSlotTimestamp({
      nowMs: nearEnd,
      previousSlotMs: nearEnd,
      spacingMs: 60_000,
      initialJitterMs: 10_000,
    });

    expect(rolledOver).toBe(
      new Date('2026-12-19T21:00:00.000Z').getTime() + 10_000
    );
  });

  it('regra de expiração: antes das 18h BRT -> mesmo dia; a partir das 18h BRT -> dia seguinte', () => {
    // Encerrou às 15:00 BRT -> mesmo dia 18:00 BRT
    expect(
      getEarliestTrialFeedbackTimeMs(new Date('2026-12-18T18:00:00.000Z'))
    ).toBe(new Date('2026-12-18T21:00:00.000Z').getTime());

    // Encerrou às 17:45 BRT -> mesmo dia 18:15 BRT (30min pós-expiração)
    expect(
      getEarliestTrialFeedbackTimeMs(new Date('2026-12-18T20:45:00.000Z'))
    ).toBe(new Date('2026-12-18T21:15:00.000Z').getTime());

    // Encerrou às 18:05 BRT -> dia seguinte 18:00 BRT
    expect(
      getEarliestTrialFeedbackTimeMs(new Date('2026-12-18T21:05:00.000Z'))
    ).toBe(new Date('2026-12-19T21:00:00.000Z').getTime());

    // Encerrou às 22:30 BRT -> dia seguinte 18:00 BRT
    expect(
      getEarliestTrialFeedbackTimeMs(new Date('2026-12-19T01:30:00.000Z'))
    ).toBe(new Date('2026-12-19T21:00:00.000Z').getTime());
  });
});

describe('enqueuePendingTrialFeedbacks e processTrialFeedbackSubscription', () => {
  const INSIDE_WINDOW = new Date('2026-12-18T21:30:00.000Z'); // 18:30 BRT
  const OUTSIDE_WINDOW = new Date('2026-12-18T17:30:00.000Z'); // 14:30 BRT

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.subscription.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.subscription.update).mockResolvedValue({} as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.contact.findMany).mockResolvedValue([]);
    vi.mocked(prisma.contact.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.chatMessage.findFirst).mockResolvedValue(null);
    vi.mocked(evolutionApi.sendTextMessage).mockResolvedValue(null);
    vi.mocked(queueTrialFeedbackJob).mockResolvedValue({
      queued: true,
      delayMs: 10_000,
    });
  });

  it('enfileira testes encerrados sem assinatura e pula assinantes, opt-out e telefones duplicados', async () => {
    vi.mocked(prisma.subscription.findMany)
      // rows
      .mockResolvedValueOnce([
        {
          id: 'sub-ok-1',
          phone: '5516999991111',
          expiresAt: new Date(INSIDE_WINDOW.getTime() - 2 * 60 * 60_000),
          contact: {
            id: 'c1',
            phone: '5516999991111',
            name: 'João',
            companyId: 'comp-1',
            optOut: false,
            preferredInstanceName: 'chip-a',
          },
        } as never,
        {
          id: 'sub-dup-older',
          phone: '5516999991111',
          expiresAt: new Date(INSIDE_WINDOW.getTime() - 4 * 60 * 60_000),
          contact: null,
        } as never,
        {
          id: 'sub-paid',
          phone: '5516999992222',
          expiresAt: new Date(INSIDE_WINDOW.getTime() - 3 * 60 * 60_000),
          contact: null,
        } as never,
        {
          id: 'sub-optout',
          phone: '5516999993333',
          expiresAt: new Date(INSIDE_WINDOW.getTime() - 3 * 60 * 60_000),
          contact: {
            id: 'c3',
            phone: '5516999993333',
            name: 'Maria',
            companyId: 'comp-1',
            optOut: true,
            preferredInstanceName: null,
          },
        } as never,
      ])
      // activeSubs
      .mockResolvedValueOnce([{ phone: '5516999992222' } as never])
      // recentFeedbackSubs
      .mockResolvedValueOnce([]);

    const res = await enqueuePendingTrialFeedbacks(INSIDE_WINDOW);

    expect(res).toEqual({ enqueued: 1, skipped: 3 });
    expect(queueTrialFeedbackJob).toHaveBeenCalledTimes(1);
    expect(queueTrialFeedbackJob).toHaveBeenCalledWith(
      { subscriptionId: 'sub-ok-1', phone: '5516999991111' },
      INSIDE_WINDOW,
      new Date(INSIDE_WINDOW.getTime() - 2 * 60 * 60_000)
    );
  });

  it('retorna outside_window fora de 18h-20h BRT e não envia mensagem', async () => {
    const res = await processTrialFeedbackSubscription('sub-1', OUTSIDE_WINDOW);
    expect(res).toEqual({ status: 'outside_window' });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('reagenda para o próximo dia quando o teste encerrou após 18h BRT do mesmo dia', async () => {
    const expiredAt1805Brt = new Date('2026-12-18T21:05:00.000Z'); // 18:05 BRT
    const now1840Brt = new Date('2026-12-18T21:40:00.000Z'); // 18:40 BRT
    vi.mocked(prisma.subscription.findUnique).mockResolvedValue({
      id: 'sub-after-18',
      phone: '5516999997777',
      status: 'trial',
      feedbackSentAt: null,
      createdAt: new Date('2026-12-18T17:05:00.000Z'),
      expiresAt: expiredAt1805Brt,
      contact: {
        id: 'c7',
        phone: '5516999997777',
        companyId: 'comp-1',
        optOut: false,
        preferredInstanceName: 'chip-a',
      },
    } as never);

    const res = await processTrialFeedbackSubscription(
      'sub-after-18',
      now1840Brt
    );

    expect(res).toEqual({
      status: 'outside_window',
      nextAllowedAtMs: new Date('2026-12-19T21:00:00.000Z').getTime(),
    });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('pula envio se o cliente assinou enquanto aguardava na fila', async () => {
    vi.mocked(prisma.subscription.findUnique).mockResolvedValue({
      id: 'sub-1',
      phone: '5516999991111',
      status: 'trial',
      feedbackSentAt: null,
      createdAt: new Date(INSIDE_WINDOW.getTime() - 6 * 60 * 60_000),
      expiresAt: new Date(INSIDE_WINDOW.getTime() - 2 * 60 * 60_000),
      contact: {
        id: 'c1',
        phone: '5516999991111',
        companyId: 'comp-1',
        optOut: false,
        preferredInstanceName: 'chip-teste',
      },
    } as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-active-new',
    } as never);

    const res = await processTrialFeedbackSubscription('sub-1', INSIDE_WINDOW);

    expect(res).toEqual({ status: 'skipped' });
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('envia exatamente pelo chip que gerou o teste / conversou com o lead', async () => {
    vi.mocked(prisma.subscription.findUnique).mockResolvedValue({
      id: 'sub-trial-chip',
      phone: '5516999994444',
      username: 'teste_user',
      status: 'trial',
      feedbackSentAt: null,
      trialInstanceName: 'chip-gerou-teste',
      createdAt: new Date(INSIDE_WINDOW.getTime() - 6 * 60 * 60_000),
      expiresAt: new Date(INSIDE_WINDOW.getTime() - 2 * 60 * 60_000),
      contact: {
        id: 'c4',
        phone: '5516999994444',
        name: 'Luiz',
        companyId: 'comp-1',
        optOut: false,
        preferredInstanceName: null,
      },
    } as never);

    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-gerou-teste', companyId: 'comp-1' } as never,
    ]);

    const res = await processTrialFeedbackSubscription(
      'sub-trial-chip',
      INSIDE_WINDOW
    );

    expect(res).toEqual({ status: 'sent', instanceName: 'chip-gerou-teste' });
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'chip-gerou-teste',
      '5516999994444',
      `Boa noite, Luiz! Tudo bem? 😊\n\n${TRIAL_FEEDBACK_MESSAGE}`
    );
  });

  it('prioriza preferredInstanceName (conversa) e faz fallback para trialInstanceName ou histórico', async () => {
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
      { name: 'chip-conversa', companyId: 'comp-1' } as never,
      { name: 'chip-gerou-teste', companyId: 'comp-1' } as never,
    ]);

    const picked = await pickTrialFeedbackInstance({
      companyId: 'comp-1',
      phone: '5516999995555',
      preferredInstanceName: 'chip-conversa',
      trialInstanceName: 'chip-gerou-teste',
    });

    expect(picked).toBe('chip-conversa');
  });

  it('reverte feedbackSentAt se falhar o envio para permitir retry na fila', async () => {
    vi.mocked(prisma.subscription.findUnique).mockResolvedValue({
      id: 'sub-fail',
      phone: '5516999996666',
      username: 'teste_fail',
      status: 'trial',
      feedbackSentAt: null,
      trialInstanceName: 'chip-1',
      createdAt: new Date(INSIDE_WINDOW.getTime() - 6 * 60 * 60_000),
      expiresAt: new Date(INSIDE_WINDOW.getTime() - 2 * 60 * 60_000),
      contact: null,
    } as never);
    vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue([
      { name: 'chip-1', companyId: null } as never,
    ]);
    vi.mocked(evolutionApi.sendTextMessage).mockRejectedValueOnce(
      new Error('Evolution offline')
    );

    await expect(
      processTrialFeedbackSubscription('sub-fail', INSIDE_WINDOW)
    ).rejects.toThrow('Evolution offline');

    expect(prisma.subscription.update).toHaveBeenCalledWith({
      where: { id: 'sub-fail' },
      data: { feedbackSentAt: null },
    });
  });
});
