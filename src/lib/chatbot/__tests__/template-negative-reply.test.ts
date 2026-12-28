import { describe, expect, it } from 'vitest';
import {
  buildTemplateNegativeHint,
  enforceTemplateNegativeReply,
  isBareNegativeReply,
  isTemplateNegativeReply,
  TEMPLATE_NEGATIVE_FALLBACK_REPLY,
} from '../template-negative-reply';

const TEMPLATE_HISTORY =
  'Você: 📺 Você já conhece o Zuxo Player? O Cine On, em parceria com o Zuxo Player, traz uma nova experiência... Basta baixar o Zuxo Player na sua TV, Celular ou computador e me avisar aqui. Vou liberar seu teste!';

describe('template-negative-reply', () => {
  it('reconhece "não" curto como resposta negativa', () => {
    expect(isBareNegativeReply('Não')).toBe(true);
    expect(isBareNegativeReply('nao')).toBe(true);
    expect(isBareNegativeReply('Não conheço')).toBe(true);
    expect(isBareNegativeReply('ainda não')).toBe(true);
    expect(isBareNegativeReply('não quero')).toBe(false);
    expect(isBareNegativeReply('não tenho interesse')).toBe(false);
  });

  it('"não" após o template = não conhece, não é recusa', () => {
    expect(isTemplateNegativeReply('Não', TEMPLATE_HISTORY)).toBe(true);
    expect(
      isTemplateNegativeReply(
        'não',
        'Você: Trabalhamos com o aplicativo *Zuxo*: você já tem ele instalado? Se tiver, eu já libero seu teste grátis.'
      )
    ).toBe(true);
  });

  it('"não" sem a pergunta do template não dispara a trava', () => {
    expect(
      isTemplateNegativeReply('Não', 'Você: Quer renovar seu plano?')
    ).toBe(false);
    expect(isTemplateNegativeReply('não quero', TEMPLATE_HISTORY)).toBe(
      false
    );
  });

  it('hint manda continuar ensinando e proíbe encerrar como recusa', () => {
    const hint = buildTemplateNegativeHint();
    expect(hint).toContain('NÃO CONHECE');
    expect(hint).toContain('se mudar de ideia');
    expect(hint).toContain('ensine a baixar');
  });

  it('trava troca encerramento de recusa pela continuação', () => {
    expect(
      enforceTemplateNegativeReply(
        'Não',
        TEMPLATE_HISTORY,
        'Sem problema! Se mudar de ideia, é só me chamar 😊'
      )
    ).toBe(TEMPLATE_NEGATIVE_FALLBACK_REPLY);
  });

  it('trava não mexe em resposta que continua o atendimento', () => {
    const good =
      'Tranquilo! Você vai assistir na TV ou no celular? Te ensino a baixar o *Zuxo Player*.';
    expect(enforceTemplateNegativeReply('Não', TEMPLATE_HISTORY, good)).toBe(
      good
    );
  });

  it('trava não mexe fora do contexto do template', () => {
    const closing = 'Sem problema! Se mudar de ideia, é só me chamar 😊';
    expect(
      enforceTemplateNegativeReply(
        'Não',
        'Você: Quer renovar seu plano?',
        closing
      )
    ).toBe(closing);
  });
});
