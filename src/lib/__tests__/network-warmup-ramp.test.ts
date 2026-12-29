import { describe, expect, it } from 'vitest';
import {
  allocateGlobalBudget,
  allowedContactsForDay,
  GLOBAL_DAILY_MESSAGE_CAP,
  MAX_CONTACTS_PER_CHIP,
  messagesPerPairForDay,
  randomTimestampToday,
  selectActiveContacts,
  warmupDay,
} from '../network-warmup-ramp';

describe('network warmup ramp aleatório (regra 2026-12-29)', () => {
  it('até o dia 3 só uma conversa', () => {
    expect(allowedContactsForDay(1, 'chip:2026-12-29')).toBe(1);
    expect(allowedContactsForDay(2, 'chip:2026-12-29')).toBe(1);
    expect(allowedContactsForDay(3, 'chip:2026-12-29')).toBe(1);
  });

  it('dia 4 duas, dia 5 nenhuma, dia 6 uma', () => {
    expect(allowedContactsForDay(4, 'chip:x')).toBe(2);
    expect(allowedContactsForDay(5, 'chip:x')).toBe(0);
    expect(allowedContactsForDay(6, 'chip:x')).toBe(1);
    expect(selectActiveContacts(['a', 'b'], 5, 'chip:x')).toEqual([]);
  });

  it('dia 7+ é aleatório, irregular e nunca passa de 12 chips', () => {
    const values = new Set<number>();
    for (let day = 7; day <= 60; day++) {
      for (const chip of ['a', 'b', 'c', 'd', 'e']) {
        const n = allowedContactsForDay(day, `${chip}:2027-01-01`);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(MAX_CONTACTS_PER_CHIP);
        values.add(n);
      }
    }
    // Irregular de verdade: vários valores diferentes, incluindo descanso.
    expect(values.size).toBeGreaterThan(4);
    expect(values.has(0)).toBe(true);
  });

  it('sorteio é estável no mesmo chip+dia (reagendar não muda)', () => {
    expect(allowedContactsForDay(20, 'chip:2027-01-10')).toBe(
      allowedContactsForDay(20, 'chip:2027-01-10')
    );
    expect(messagesPerPairForDay(20, 'chip:2027-01-10')).toBe(
      messagesPerPairForDay(20, 'chip:2027-01-10')
    );
  });

  it('mensagens por conversa: 1 no começo, aleatório 1-3 depois', () => {
    expect(messagesPerPairForDay(1, 'chip:x')).toBe(1);
    expect(messagesPerPairForDay(6, 'chip:x')).toBe(1);
    for (let day = 7; day <= 40; day++) {
      const n = messagesPerPairForDay(day, `chip:${day}`);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(3);
    }
  });

  it('teto global: soma entre todos os chips nunca passa de 150', () => {
    // 20 chips pedindo 36 msgs cada = 720 pedidos, só 150 saem.
    const granted = allocateGlobalBudget(Array(20).fill(36));
    expect(granted.reduce((a, b) => a + b, 0)).toBe(GLOBAL_DAILY_MESSAGE_CAP);
    expect(Math.max(...granted) - Math.min(...granted)).toBeLessThanOrEqual(1);
    // Pedido menor que o teto passa inteiro.
    expect(allocateGlobalBudget([1, 2, 0, 3])).toEqual([1, 2, 0, 3]);
    expect(allocateGlobalBudget([])).toEqual([]);
  });

  it('horário aleatório fica entre 00:00 e 23:59 de São Paulo', () => {
    const dayKey = '2027-01-10';
    const dayStart = new Date(`${dayKey}T00:00:00-03:00`).getTime();
    const beforeDay = new Date(dayStart - 60 * 1000);
    const hours = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const ts = randomTimestampToday(dayKey, `chip${i}:5511999:0`, beforeDay);
      expect(ts).toBeGreaterThanOrEqual(dayStart);
      expect(ts).toBeLessThan(dayStart + 24 * 60 * 60 * 1000);
      hours.add(new Date(ts - 3 * 60 * 60 * 1000).getUTCHours());
    }
    expect(hours.size).toBeGreaterThan(12);
  });

  it('horário sorteado no passado não vira rajada atrasada', () => {
    const dayKey = '2027-01-10';
    const now = new Date(`${dayKey}T18:00:00-03:00`);
    for (let i = 0; i < 100; i++) {
      const ts = randomTimestampToday(dayKey, `chip${i}:x:0`, now);
      expect(ts).toBeGreaterThan(now.getTime());
      expect(ts).toBeLessThan(
        new Date(`${dayKey}T00:00:00-03:00`).getTime() + 24 * 60 * 60 * 1000
      );
    }
  });

  it('estado antigo com malha completa volta pro ramp', () => {
    const contacts = ['a', 'b', 'c', 'd', 'e'];
    expect(selectActiveContacts(contacts, 1, 'chip:x')).toHaveLength(1);
    expect(selectActiveContacts(contacts, 4, 'chip:x')).toHaveLength(2);
  });

  it('dia do aquecimento conta a partir do início', () => {
    const start = new Date('2026-12-29T12:00:00Z');
    expect(warmupDay(start, start)).toBe(1);
    expect(warmupDay(start, new Date('2026-12-30T12:00:00Z'))).toBe(2);
    expect(warmupDay(start, new Date('2027-01-05T12:00:00Z'))).toBe(8);
  });
});
