import { describe, expect, it } from 'vitest';
import {
  sanitizeAiUrls,
  splitUrlAndTrailingPunctuation,
  stripAiControlAndReasoningTags,
} from '../ai-output-sanitizer';

describe('stripAiControlAndReasoningTags', () => {
  it('remove rascunho prévio encerrado por /final e </commentary> preservando a resposta final', () => {
    const leaked = `🎬 Olá, seja bem-vindo à Cine ON!

Aqui você tem acesso a mais de 25.000 conteúdos de streaming e canais, incluindo todos os canais de jogos totalmente liberados! ⚽🎮📺

Trabalhamos com o aplicativo *Zuxo Player*: hoje ele é o mais atualizado e funciona em quase todos os dispositivos. 📺

Você já tem ele instalado? Se tiver, eu já libero seu teste grátis. Se não tiver, é só baixar na loja de aplicativos do seu aparelho — se não achar, me fala onde está tentando baixar que eu te ajudo a baixar! 😊
/final
</commentary>🎬 Olá, seja bem-vindo à Cine ON!

Aqui você tem acesso a mais de 25.000 conteúdos de streaming e canais, incluindo todos os canais de jogos totalmente liberados! ⚽🎮📺

Trabalhamos com o aplicativo *Zuxo Player*: hoje ele é o mais atualizado e funciona em quase todos os dispositivos. 📺

Você já tem ele instalado? Se tiver, eu já libero seu teste grátis. Se não tiver, é só baixar na loja de aplicativos do seu aparelho — se não achar, me fala onde está tentando baixar que eu te ajudo a baixar! 😊`;

    const cleaned = stripAiControlAndReasoningTags(leaked);
    expect(cleaned).not.toContain('/final');
    expect(cleaned).not.toContain('</commentary>');
    expect(cleaned.startsWith('🎬 Olá, seja bem-vindo à Cine ON!')).toBe(true);
    expect(cleaned.match(/🎬 Olá, seja bem-vindo à Cine ON!/g)).toHaveLength(1);
  });

  it('remove blocos fechados <commentary>, <think> e <analysis>', () => {
    const raw = `<commentary>Pensando na melhor resposta</commentary><think>Mais raciocínio</think>Oi! Tudo bem? Posso liberar seu teste no *Zuxo Player* agora [[SIGMA_ACTION:CREATE_TRIAL:zuxo]]`;
    expect(stripAiControlAndReasoningTags(raw)).toBe(
      'Oi! Tudo bem? Posso liberar seu teste no *Zuxo Player* agora [[SIGMA_ACTION:CREATE_TRIAL:zuxo]]'
    );
  });

  it('remove tokens de canal Harmony mantendo apenas o canal final', () => {
    const raw = `<|channel|>analysis<|message|>Preciso responder o lead.<|end|><|start|>assistant<|channel|>final<|message|>Olá! Como posso ajudar hoje?<|return|>`;
    expect(stripAiControlAndReasoningTags(raw)).toBe(
      'Olá! Como posso ajudar hoje?'
    );
  });

  it('remove rascunho antes de linha isolada /final sem quebrar URLs', () => {
    const rawDraft = `Rascunho interno\n/final\nAcesse https://painelplus.site/#/checkout/final para pagar.`;
    expect(stripAiControlAndReasoningTags(rawDraft)).toBe(
      'Acesse https://painelplus.site/#/checkout/final para pagar.'
    );
  });
});

describe('splitUrlAndTrailingPunctuation', () => {
  it('separa ponto final, vírgula e exclamação colados no fim da URL', () => {
    expect(
      splitUrlAndTrailingPunctuation('https://cineon.ftech-apps.com.br.')
    ).toEqual({
      url: 'https://cineon.ftech-apps.com.br',
      trailing: '.',
    });

    expect(
      splitUrlAndTrailingPunctuation('https://cineon.ftech-apps.com.br,')
    ).toEqual({
      url: 'https://cineon.ftech-apps.com.br',
      trailing: ',',
    });

    expect(
      splitUrlAndTrailingPunctuation('http://slim.webplayer.top/!')
    ).toEqual({
      url: 'http://slim.webplayer.top/',
      trailing: '!',
    });
  });

  it('separa parêntese de fechamento externo mas preserva parênteses balanceados na URL', () => {
    expect(
      splitUrlAndTrailingPunctuation('https://cineon.ftech-apps.com.br).')
    ).toEqual({
      url: 'https://cineon.ftech-apps.com.br',
      trailing: ').',
    });

    expect(
      splitUrlAndTrailingPunctuation(
        'https://pt.wikipedia.org/wiki/TV_(teste).'
      )
    ).toEqual({
      url: 'https://pt.wikipedia.org/wiki/TV_(teste)',
      trailing: '.',
    });
  });
});

describe('sanitizeAiUrls', () => {
  it('remove ponto final da URL e separa frase seguinte em novo parágrafo', () => {
    const input =
      'Bom dia! Tudo bem, sim 😊\n\nTemos o site da CineON: https://cineon.ftech-apps.com.br. Lá você pode conhecer melhor o serviço!';
    expect(sanitizeAiUrls(input)).toBe(
      'Bom dia! Tudo bem, sim 😊\n\nTemos o site da CineON: https://cineon.ftech-apps.com.br\n\nLá você pode conhecer melhor o serviço!'
    );
  });

  it('remove ponto final e vírgula quando a URL está no fim da linha ou mensagem', () => {
    expect(
      sanitizeAiUrls(
        'Temos o site da CineON: https://cineon.ftech-apps.com.br.'
      )
    ).toBe('Temos o site da CineON: https://cineon.ftech-apps.com.br');

    expect(
      sanitizeAiUrls(
        'Acesse https://cineon.ftech-apps.com.br, e veja os planos.'
      )
    ).toBe('Acesse https://cineon.ftech-apps.com.br e veja os planos.');
  });

  it('preserva URLs cercadas por asteriscos ou parênteses removendo apenas o ponto final', () => {
    expect(
      sanitizeAiUrls(
        'Entre no portal *http://slim.webplayer.top/* e informe o código.'
      )
    ).toBe('Entre no portal *http://slim.webplayer.top/* e informe o código.');

    expect(
      sanitizeAiUrls('Veja no site (https://cineon.ftech-apps.com.br).')
    ).toBe('Veja no site (https://cineon.ftech-apps.com.br)');
  });
});
