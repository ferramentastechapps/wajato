import { describe, expect, it } from 'vitest';
import {
  buildCurrentTimeHint,
  enforceGreetingTime,
  greetingForDate,
  saoPauloHour,
} from '../greeting-time';

// 29/12/2026 13:43 BRT = 16:43 UTC (caso do print: "ótima noite" à tarde)
const afternoon = new Date('2026-12-29T16:43:00Z');
const morning = new Date('2026-12-29T12:00:00Z'); // 09:00 BRT
const night = new Date('2026-12-30T00:30:00Z'); // 21:30 BRT

describe('greeting-time', () => {
  it('hora de São Paulo, não UTC nem do servidor', () => {
    expect(saoPauloHour(afternoon)).toBe(13);
    expect(greetingForDate(afternoon)).toBe('Boa tarde');
    expect(greetingForDate(morning)).toBe('Bom dia');
    expect(greetingForDate(night)).toBe('Boa noite');
  });

  it('dica do prompt traz data/hora e saudação correta', () => {
    const hint = buildCurrentTimeHint(afternoon);
    expect(hint).toContain('America/Sao_Paulo');
    expect(hint).toContain('Boa tarde');
  });

  it('corrige o caso do print: ótima noite às 13h vira ótima tarde', () => {
    expect(
      enforceGreetingTime(
        'Tudo bem, respeito sua opinião! Tenha uma ótima noite! 😊',
        afternoon
      )
    ).toBe('Tudo bem, respeito sua opinião! Tenha uma ótima tarde! 😊');
  });

  it('troca saudação errada preservando caixa', () => {
    expect(enforceGreetingTime('Boa noite! Como posso ajudar?', afternoon)).toBe(
      'Boa tarde! Como posso ajudar?'
    );
    expect(enforceGreetingTime('bom dia, tudo bem?', night)).toBe(
      'boa noite, tudo bem?'
    );
  });

  it('não mexe em saudação certa nem em texto sem saudação', () => {
    expect(enforceGreetingTime('Boa tarde! Tudo bem?', afternoon)).toBe(
      'Boa tarde! Tudo bem?'
    );
    expect(enforceGreetingTime('Posso te ajudar com o teste?', afternoon)).toBe(
      'Posso te ajudar com o teste?'
    );
  });
});
