import { describe, expect, it } from 'vitest';
import {
  addMonthsEndOfDayBRT,
  formatDatetimeLocalBRT,
  getEffectiveSubscriptionStatus,
  isPaidSubscriptionExpired,
  toEndOfDayBRT,
} from '../subscriptions-expiry';

describe('subscriptions-expiry (23:59 BRT)', () => {
  it('toEndOfDayBRT fixa o horário para 23:59:59-03:00 no mesmo dia de Brasília', () => {
    // 19/12/2026 15:23 BRT (= 18:23 UTC)
    const input = new Date('2026-12-19T18:23:45.000Z');
    const out = toEndOfDayBRT(input);
    expect(out.toISOString()).toBe('2026-12-20T02:59:59.000Z');
    expect(formatDatetimeLocalBRT(out)).toBe('2026-12-19T23:59');
  });

  it('addMonthsEndOfDayBRT preserva o dia do mês em Brasília mesmo quando UTC já virou para o dia seguinte', () => {
    // 17/12/2026 23:59:59 BRT (= 18/12/2026 02:59:59 UTC)
    const dec17End = new Date('2026-12-18T02:59:59.000Z');
    const next = addMonthsEndOfDayBRT(dec17End, 1);
    expect(formatDatetimeLocalBRT(next)).toBe('2027-01-17T23:59');
  });

  it('addMonthsEndOfDayBRT faz clamp de fim de mês (31/01 + 1 mês -> 28/02 23:59)', () => {
    const jan31 = new Date('2027-01-31T14:10:00-03:00');
    const feb = addMonthsEndOfDayBRT(jan31, 1);
    expect(formatDatetimeLocalBRT(feb)).toBe('2027-02-28T23:59');
  });

  it('marca assinaturas pagas vencidas como expired e mantém trial como trial', () => {
    const nowMs = new Date('2026-12-19T23:00:00Z').getTime();
    const past = '2026-12-18T02:59:00.000Z';
    const future = '2027-01-18T02:59:00.000Z';

    expect(isPaidSubscriptionExpired('active', past, nowMs)).toBe(true);
    expect(isPaidSubscriptionExpired('active', future, nowMs)).toBe(false);
    expect(isPaidSubscriptionExpired('trial', past, nowMs)).toBe(false);

    expect(getEffectiveSubscriptionStatus('active', past, nowMs)).toBe(
      'expired'
    );
    expect(getEffectiveSubscriptionStatus('active', future, nowMs)).toBe(
      'active'
    );
    expect(getEffectiveSubscriptionStatus('trial', past, nowMs)).toBe('trial');
    expect(getEffectiveSubscriptionStatus('expired', past, nowMs)).toBe(
      'expired'
    );
  });
});
