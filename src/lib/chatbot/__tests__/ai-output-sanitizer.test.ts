import { describe, expect, it } from 'vitest';
import { stripAiControlAndReasoningTags } from '../ai-output-sanitizer';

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
