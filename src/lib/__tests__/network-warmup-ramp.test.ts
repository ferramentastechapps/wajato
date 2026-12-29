import { describe, expect, it } from 'vitest';
import {
  allowedContactsForDay,
  messagesPerPairForDay,
  selectActiveContacts,
  warmupDay,
} from '../network-warmup-ramp';

describe('network warmup ramp', () => {
  it('começa com uma conversa só', () => {
    expect(allowedContactsForDay(1)).toBe(1);
    expect(allowedContactsForDay(2)).toBe(1);
    expect(messagesPerPairForDay(1)).toBe(1);
  });

  it('sobe um contato a cada 2 dias', () => {
    expect(allowedContactsForDay(3)).toBe(2);
    expect(allowedContactsForDay(5)).toBe(3);
    expect(allowedContactsForDay(7)).toBe(4);
    expect(allowedContactsForDay(15)).toBe(8);
  });

  it('mensagens por par sobem até o teto de 3', () => {
    expect(messagesPerPairForDay(3)).toBe(2);
    expect(messagesPerPairForDay(5)).toBe(3);
    expect(messagesPerPairForDay(30)).toBe(3);
  });

  it('estado antigo com malha completa volta pro ramp', () => {
    const contacts = ['a', 'b', 'c', 'd', 'e'];
    expect(selectActiveContacts(contacts, 1)).toEqual(['a']);
    expect(selectActiveContacts(contacts, 3)).toEqual(['a', 'b']);
  });

  it('dia do aquecimento conta a partir do início', () => {
    const start = new Date('2026-12-29T12:00:00Z');
    expect(warmupDay(start, start)).toBe(1);
    expect(warmupDay(start, new Date('2026-12-30T12:00:00Z'))).toBe(2);
    expect(warmupDay(start, new Date('2027-01-05T12:00:00Z'))).toBe(8);
  });
});
