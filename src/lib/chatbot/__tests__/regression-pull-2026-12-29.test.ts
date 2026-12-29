import { describe, expect, it } from 'vitest';
import { enforceGreetingTime } from '../greeting-time';
import {
  enforceSubscriptionLinkReply,
  wantsToSubscribe,
} from '../subscription-link';

// Regressão do pull de 29/12/2026: comportamentos que funcionavam no PC
// quebraram depois que o lote do GitHub entrou (snapshot baseado no
// GitHub, divergente do PC — ex.: bd94cba trocou a página modular de
// Conexões, 316 linhas, por um monolito antigo de 2.021 linhas).
// Estes testes travam os três casos relatados: link de assinatura,
// saudação pelo horário e (no teste de image-transcode) imagem sem corte.
// Se um pull futuro apagar qualquer trava, este arquivo falha.
describe('regressão pull 29/12/2026', () => {
  it('cliente quer assinar recebe link, nunca atendente (caso Leu)', () => {
    expect(wantsToSubscribe('Irei assinar')).toBe(true);
    const out = enforceSubscriptionLinkReply(
      'Irei assinar',
      '',
      'Vou chamar um atendente da equipe pra te ajudar.',
      'https://exemplo.test/assinar'
    );
    expect(out).toContain('https://exemplo.test/assinar');
    expect(out.toLowerCase()).not.toContain('atendente');
  });

  it('nunca boa noite à tarde em São Paulo (caso 13:43)', () => {
    const tardeSP = new Date('2026-12-29T16:43:00Z'); // 13:43 BRT
    const out = enforceGreetingTime('Tenha uma ótima noite!', tardeSP);
    expect(out.toLowerCase()).not.toContain('noite');
    expect(out.toLowerCase()).toContain('tarde');
  });
});
