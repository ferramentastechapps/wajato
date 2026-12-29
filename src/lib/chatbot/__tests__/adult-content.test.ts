import { describe, expect, it } from 'vitest';
import {
  ADULT_UNLOCK_REPLY,
  asksAdultUnlock,
  buildAdultUnlockHint,
  enforceAdultUnlockReply,
} from '../adult-content';

describe('adult-content', () => {
  it('caso Elton: bloqueado + como desbloquear', () => {
    expect(
      asksAdultUnlock('Como desbloquear', 'Cliente: Conteúdo adulto bloqueado')
    ).toBe(true);
    expect(asksAdultUnlock('Conteúdo adulto bloqueado')).toBe(true);
    expect(asksAdultUnlock('qual a senha do conteúdo adulto?')).toBe(true);
  });

  it('hint manda a senha 1234 e proíbe recusar', () => {
    const hint = buildAdultUnlockHint();
    expect(hint).toContain('1234');
    expect(hint).toContain('NUNCA recuse');
  });

  it('recusa da IA é trocada pela senha', () => {
    const refusal =
      'Não posso ajudar a desbloquear conteúdo adulto. Se a mensagem apareceu por engano, me conta o que aparece na tela 😊';
    expect(
      enforceAdultUnlockReply(
        'Como desbloquear',
        'Cliente: Conteúdo adulto bloqueado',
        refusal
      )
    ).toBe(ADULT_UNLOCK_REPLY);
    expect(ADULT_UNLOCK_REPLY).toContain('1234');
  });

  it('resposta já com a senha passa intacta', () => {
    const ok = 'Digita 1234 que desbloqueia 😊';
    expect(enforceAdultUnlockReply('conteúdo adulto bloqueado', '', ok)).toBe(
      ok
    );
  });

  it('fora do tema não mexe', () => {
    const reply = 'Procura o Zuxo Player na loja da TV 😊';
    expect(enforceAdultUnlockReply('como instalo na tv?', '', reply)).toBe(
      reply
    );
    expect(asksAdultUnlock('qual o preço do plano?')).toBe(false);
  });
});
