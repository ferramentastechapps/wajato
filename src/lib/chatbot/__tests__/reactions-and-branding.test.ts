import { describe, expect, it } from 'vitest';
import {
  extractReactionEmoji,
  formatReactionBody,
  isPositiveReactionOrEmoji,
} from '../reactions';
import { normalizeZuxoBrandText } from '../zuxo-branding';

describe('reactions helper', () => {
  it('identifica reações e emojis positivos como confirmação', () => {
    expect(isPositiveReactionOrEmoji('👍')).toBe(true);
    expect(isPositiveReactionOrEmoji('👍🏻')).toBe(true);
    expect(isPositiveReactionOrEmoji('❤️')).toBe(true);
    expect(isPositiveReactionOrEmoji('✅')).toBe(true);
    expect(isPositiveReactionOrEmoji('[Reação: 👍]')).toBe(true);
    expect(isPositiveReactionOrEmoji('👍\n👍')).toBe(true);
  });

  it('rejeita reações negativas, texto comum e vazio', () => {
    expect(isPositiveReactionOrEmoji('')).toBe(false);
    expect(isPositiveReactionOrEmoji('👎')).toBe(false);
    expect(isPositiveReactionOrEmoji('quero teste')).toBe(false);
    expect(isPositiveReactionOrEmoji('👍 mas não achei')).toBe(false);
  });

  it('formata e extrai rótulo de reação', () => {
    expect(formatReactionBody(' 👍 ')).toBe('[Reação: 👍]');
    expect(extractReactionEmoji('[Reação: ❤️]')).toBe('❤️');
    expect(extractReactionEmoji('oi')).toBeNull();
  });
});

describe('normalizeZuxoBrandText', () => {
  it('substitui Zuxo solto por Zuxo Player preservando Player existente', () => {
    expect(normalizeZuxoBrandText('Baixe o app *Zuxo* na loja.')).toBe(
      'Baixe o app *Zuxo Player* na loja.'
    );
    expect(normalizeZuxoBrandText('Baixe o Zuxo Player na loja.')).toBe(
      'Baixe o Zuxo Player na loja.'
    );
    expect(normalizeZuxoBrandText('Procure por ZUXO na TV')).toBe(
      'Procure por ZUXO PLAYER na TV'
    );
  });

  it('preserva URLs e tags SIGMA_ACTION', () => {
    const input =
      'Baixe o Zuxo no site zuxo.app [[SIGMA_ACTION:SEND_MEDIA:zuxo]] [[SIGMA_ACTION:CREATE_TRIAL:zuxo]]';
    expect(normalizeZuxoBrandText(input)).toBe(
      'Baixe o Zuxo Player no site zuxo.app [[SIGMA_ACTION:SEND_MEDIA:zuxo]] [[SIGMA_ACTION:CREATE_TRIAL:zuxo]]'
    );
  });
});
