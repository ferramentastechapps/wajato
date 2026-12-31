import { describe, expect, it } from 'vitest';
import {
  ALREADY_HAS_APP_FALLBACK_REPLY,
  detectAlreadyHasApp,
  enforceAlreadyHasAppReply,
} from '../hook-reply-intent';

describe('cliente já tem o aplicativo (print de 30/12)', () => {
  it('caso do print: não manda template, responde conforme', () => {
    expect(
      detectAlreadyHasApp('Oi,tudo bem?\neu já tenho o aplicativo, muito obrigado')
    ).toBe(true);
  });

  it('variações de já tenho/baixei/instalei', () => {
    expect(detectAlreadyHasApp('já tenho o app')).toBe(true);
    expect(detectAlreadyHasApp('ja baixei o zuxo')).toBe(true);
    expect(detectAlreadyHasApp('já instalei o aplicativo')).toBe(true);
    expect(detectAlreadyHasApp('tenho o Zuxo Player instalado')).toBe(true);
    expect(detectAlreadyHasApp('o aplicativo já está instalado')).toBe(true);
    expect(detectAlreadyHasApp('já uso o unitv')).toBe(true);
    expect(detectAlreadyHasApp('já sou cliente de vocês')).toBe(true);
  });

  it('NÃO dispara: não tenho / ainda não baixei segue fluxo normal', () => {
    expect(detectAlreadyHasApp('não tenho o aplicativo')).toBe(false);
    expect(detectAlreadyHasApp('ainda não baixei')).toBe(false);
    expect(detectAlreadyHasApp('Não')).toBe(false);
    expect(detectAlreadyHasApp('não conheço')).toBe(false);
    expect(detectAlreadyHasApp('Oi, tudo bem?')).toBe(false);
    expect(detectAlreadyHasApp('quero conhecer')).toBe(false);
  });

  it('trava troca reapresentação pela resposta conforme', () => {
    expect(
      enforceAlreadyHasAppReply(
        'eu já tenho o aplicativo, muito obrigado',
        '📺 Você já conhece o Zuxo Player? Temos mais de 25 mil conteúdos!'
      )
    ).toBe(ALREADY_HAS_APP_FALLBACK_REPLY);
  });

  it('trava não mexe em resposta conforme nem em outro assunto', () => {
    const conforme = 'Perfeito! Já libero seu teste grátis agora 😊';
    expect(
      enforceAlreadyHasAppReply('já tenho o aplicativo', conforme)
    ).toBe(conforme);
    const outro = 'Você já conhece o Zuxo Player?';
    expect(enforceAlreadyHasAppReply('Oi', outro)).toBe(outro);
  });
});
