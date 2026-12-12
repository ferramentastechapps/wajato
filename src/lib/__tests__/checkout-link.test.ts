import { describe, it, expect } from 'vitest';
import { replaceCheckoutLinks } from '../chatbot/checkout-link';

const REAL = 'https://painelplus.site/#/checkout/mVLlJEKWQw/ywDmJkEwWp';

describe('replaceCheckoutLinks', () => {
  it('troca link remendado pelo link real', () => {
    const text = `Acesse: ${REAL}/ywDmJkEwWp e escolha o plano`;
    expect(replaceCheckoutLinks(text, REAL)).toBe(`Acesse: ${REAL} e escolha o plano`);
  });

  it('preserva negrito do WhatsApp em volta do link', () => {
    expect(replaceCheckoutLinks(`*${REAL}/x*`, REAL)).toBe(`*${REAL}*`);
  });

  it('não mexe em texto sem link de checkout', () => {
    expect(replaceCheckoutLinks('Oi, tudo bem?', REAL)).toBe('Oi, tudo bem?');
  });
});
