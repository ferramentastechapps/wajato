import { describe, expect, it } from 'vitest';
import {
  buildDailyHistory,
  buildPeriodVolumeHistory,
  toBrazilDateKey,
} from '../ops-repository';

describe('ops-repository daily metrics', () => {
  it('converte timestamps UTC de fim de noite para a data correta no Brasil', () => {
    // 2026-12-17 22:25 BRT = 2026-12-18 01:25 UTC
    const date = new Date('2026-12-18T01:25:00Z');
    expect(toBrazilDateKey(date)).toBe('2026-12-17');
  });

  it('inclui mensagens com hook prévio enviado (PENDING + hookStatus=SENT) no volume diário', () => {
    const now = new Date('2026-12-17T22:25:00Z'); // 19:25 BRT em 17/12
    const history = buildDailyHistory(
      [
        {
          status: 'PENDING',
          hookStatus: 'SENT',
          hookSentAt: new Date('2026-12-17T18:00:00Z'),
          updatedAt: new Date('2026-12-17T18:00:00Z'),
        },
        {
          status: 'PENDING',
          hookStatus: 'SENT',
          hookSentAt: new Date('2026-12-17T18:10:00Z'),
          deliveredAt: new Date('2026-12-17T18:11:00Z'),
          updatedAt: new Date('2026-12-17T18:11:00Z'),
        },
        {
          status: 'PENDING',
          hookStatus: 'SENT',
          hookSentAt: new Date('2026-12-17T18:20:00Z'),
          deliveredAt: new Date('2026-12-17T18:21:00Z'),
          readAt: new Date('2026-12-17T18:22:00Z'),
          updatedAt: new Date('2026-12-17T18:22:00Z'),
        },
        {
          status: 'DELIVERED',
          hookStatus: 'REPLIED',
          sentAt: new Date('2026-12-17T19:00:00Z'),
          updatedAt: new Date('2026-12-17T19:01:00Z'),
        },
        {
          status: 'READ',
          hookStatus: 'REPLIED',
          sentAt: new Date('2026-12-17T19:10:00Z'),
          updatedAt: new Date('2026-12-17T19:12:00Z'),
        },
        {
          status: 'FAILED',
          updatedAt: new Date('2026-12-17T19:20:00Z'),
        },
      ],
      now
    );

    expect(history).toHaveLength(7);
    const today = history[history.length - 1];
    expect(today).toEqual({
      date: '2026-12-17',
      sent: 1,
      delivered: 2,
      read: 2,
      failed: 1,
    });
  });

  it('mantém ordenação cronológica dos últimos 7 dias terminando na data local BRT', () => {
    const now = new Date('2026-12-18T01:30:00Z'); // 22:30 BRT ainda em 17/12
    const history = buildDailyHistory([], now);
    expect(history[0].date).toBe('2026-12-11');
    expect(history[6].date).toBe('2026-12-17');
  });

  it('gera séries horárias para Dia (1), 30/90 dias e mensais para 1 ano (365)', () => {
    const now = new Date('2026-12-17T22:25:00Z'); // 19:25 BRT em 17/12
    const logs = [
      {
        status: 'READ',
        sentAt: new Date('2026-12-17T18:10:00Z'), // 15:10 BRT
        updatedAt: new Date('2026-12-17T18:10:00Z'),
      },
    ];

    const todayHourly = buildPeriodVolumeHistory(logs, '1', now);
    expect(todayHourly).toHaveLength(24);
    expect(todayHourly[15].label).toBe('15h');
    expect(todayHourly[15].read).toBe(1);

    expect(buildPeriodVolumeHistory(logs, '30', now)).toHaveLength(30);
    expect(buildPeriodVolumeHistory(logs, '90', now)).toHaveLength(90);

    const yearly = buildPeriodVolumeHistory(logs, '365', now);
    expect(yearly).toHaveLength(12);
    expect(yearly[11].read).toBe(1);
  });
});
