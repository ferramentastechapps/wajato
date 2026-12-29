import { describe, expect, it } from 'vitest';
import {
  buildSubscriptionLinkHint,
  buildSubscriptionLinkReply,
  enforceSubscriptionLinkReply,
  wantsToSubscribe,
} from '../subscription-link';

const PAY_URL = 'https://painelplus.site/#/checkout/abc123';

describe('subscription-link', () => {
  it('caso Leu: "Irei assinar" é pedido de link, não de atendente', () => {
    expect(wantsToSubscribe('Irei assinar')).toBe(true);
    expect(wantsToSubscribe('quero assinar')).toBe(true);
    expect(wantsToSubscribe('Pode colocar em mais de uma tv ?')).toBe(false);
    expect(
      wantsToSubscribe(
        'Ok',
        'Cliente: Irei assinar\nVocê: vou chamar um atendente da equipe'
      )
    ).toBe(true);
  });

  it('variações de assinar/renovar/pedir link', () => {
    expect(wantsToSubscribe('vou renovar')).toBe(true);
    expect(wantsToSubscribe('como faço pra assinar?')).toBe(true);
    expect(wantsToSubscribe('manda o link da assinatura')).toBe(true);
    expect(
      wantsToSubscribe('me passa o link', 'Você: a assinatura custa R$ 20')
    ).toBe(true);
  });

  it('preço e negação não disparam link', () => {
    expect(wantsToSubscribe('quanto custa assinar?')).toBe(false);
    expect(wantsToSubscribe('não quero assinar agora')).toBe(false);
    expect(wantsToSubscribe('qual o preço do plano?')).toBe(false);
    expect(wantsToSubscribe('como instalo na tv?')).toBe(false);
  });

  it('resposta chamando atendente é trocada pelo link', () => {
    const handoff =
      'Como você quer assinar, vou chamar um atendente da equipe para te ajudar a escolher o plano certinho.';
    const out = enforceSubscriptionLinkReply('Irei assinar', '', handoff, PAY_URL);
    expect(out).toBe(buildSubscriptionLinkReply(PAY_URL));
    expect(out).toContain(PAY_URL);
    expect(out).not.toContain('atendente');
  });

  it('resposta útil sem link ganha o link anexado; com link passa intacta', () => {
    const plans = 'Temos planos para 1, 2 ou 3 TVs ao mesmo tempo 😊';
    expect(
      enforceSubscriptionLinkReply('quero assinar', '', plans, PAY_URL)
    ).toContain(PAY_URL);
    const ok = `Assina por aqui:\n${PAY_URL}`;
    expect(enforceSubscriptionLinkReply('quero assinar', '', ok, PAY_URL)).toBe(ok);
  });

  it('sem payUrl salvo não inventa link; fora do tema não mexe', () => {
    const reply = 'Vou chamar um atendente da equipe 😊';
    expect(enforceSubscriptionLinkReply('quero assinar', '', reply, null)).toBe(reply);
    expect(
      enforceSubscriptionLinkReply('como instalo?', '', reply, PAY_URL)
    ).toBe(reply);
  });

  it('hint manda o link e proíbe atendente/HUMAN_HANDOFF', () => {
    const hint = buildSubscriptionLinkHint(PAY_URL);
    expect(hint).toContain(PAY_URL);
    expect(hint).toContain('NUNCA');
    expect(hint).toContain('HUMAN_HANDOFF');
  });
});
