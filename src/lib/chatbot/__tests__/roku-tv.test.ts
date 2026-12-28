import { describe, expect, it } from 'vitest';
import {
  buildRokuTvHint,
  enforceRokuTvReply,
  isBadRokuReply,
  mentionsRokuTv,
  shouldForceMsxTrial,
  shouldSendMsxTutorial,
  ROKU_TV_FALLBACK_REPLY,
} from '../roku-tv';

describe('roku-tv', () => {
  it('detecta Roku na mensagem e no histórico', () => {
    expect(mentionsRokuTv('funcionando em tv sistema Roku??')).toBe(true);
    expect(mentionsRokuTv('baixei', 'Cliente: minha tv é roku')).toBe(true);
    expect(mentionsRokuTv('minha tv é samsung')).toBe(false);
  });

  it('hint manda Zuxo, senão Media Station X, e proíbe portal', () => {
    const hint = buildRokuTvHint();
    expect(hint).toContain('Zuxo Player');
    expect(hint).toContain('Media Station X');
    expect(hint).toContain('NUNCA mande portal slim');
  });

  it('caso Jhowene: portal slim vira orientação certa', () => {
    const bad =
      'Na Roku, não consigo confirmar que o Zuxo Player esteja disponível. Você pode assistir pelo navegador da TV, acessando o portal abaixo: http://slim.webplayer.top Se não abrir, me avise 😊';
    expect(isBadRokuReply(bad)).toBe(true);
    expect(
      enforceRokuTvReply('funcionando em tv sistema Roku??', '', bad)
    ).toBe(ROKU_TV_FALLBACK_REPLY);
    expect(ROKU_TV_FALLBACK_REPLY).toContain('qual você baixou');
  });

  it('resposta certa passa intacta', () => {
    const ok =
      'Funciona sim! Procura por Zuxo Player, se não achar procura por Media Station X, me fala qual vc baixou';
    expect(enforceRokuTvReply('tv roku?', '', ok)).toBe(ok);
  });

  it('sem Roku na conversa, não mexe (portal pode ser de outro aparelho)', () => {
    const portal = 'Acessa pelo navegador: http://slim.webplayer.top';
    expect(enforceRokuTvReply('no computador?', '', portal)).toBe(portal);
  });

  it('tutorial MSX sempre que baixar o Media Station X', () => {
    expect(shouldSendMsxTutorial('baixei o media station x')).toBe(true);
    expect(shouldSendMsxTutorial('media station x', 'qual você baixou?')).toBe(true);
    expect(shouldSendMsxTutorial('instalei o msx')).toBe(true);
    expect(shouldSendMsxTutorial('baixei esse', 'procura por Media Station X')).toBe(true);
  });

  it('não força tutorial sem MSX ou com ambiguidade Zuxo/MSX', () => {
    expect(shouldSendMsxTutorial('baixei o zuxo player')).toBe(false);
    expect(shouldSendMsxTutorial('baixei esse', 'Zuxo Player ou Media Station X, qual baixou?')).toBe(false);
    expect(shouldSendMsxTutorial('minha tv é roku')).toBe(false);
  });

  it('baixou MSX força gerar teste grátis junto do tutorial', () => {
    expect(shouldForceMsxTrial('baixei o media station x')).toBe(true);
    expect(shouldForceMsxTrial('media station x', 'qual você baixou?')).toBe(true);
    expect(shouldForceMsxTrial('baixei o zuxo player')).toBe(false);
    expect(shouldForceMsxTrial('minha tv é roku')).toBe(false);
  });

  it('pedir tutorial de novo não gera teste novo', () => {
    const hist = 'digite msx-view.com e clique Yes';
    expect(
      shouldForceMsxTrial('me manda o tutorial do media station x de novo', hist)
    ).toBe(false);
  });

  it('não reenvia tutorial já enviado, salvo se pedir de novo', () => {
    const hist = 'digite msx-view.com e clique Yes';
    expect(shouldSendMsxTutorial('baixei o media station x', hist)).toBe(false);
    expect(shouldSendMsxTutorial('me manda o tutorial do media station x de novo', hist)).toBe(true);
  });
});
