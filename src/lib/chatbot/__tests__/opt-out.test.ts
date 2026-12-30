import { describe, expect, it } from 'vitest';
import { OPT_OUT_REPLY, detectOptOut } from '../opt-out';

describe('opt-out automático', () => {
  it('caso do print de 30/12: "Obrigado, não tenho interesse"', () => {
    expect(detectOptOut('Obrigado, não tenho interesse')).toBe(true);
  });

  it('variações de sem interesse', () => {
    expect(detectOptOut('não tenho interesse')).toBe(true);
    expect(detectOptOut('Nao tenho nenhum interesse')).toBe(true);
    expect(detectOptOut('sem interesse, obrigado')).toBe(true);
    expect(detectOptOut('não me interessa')).toBe(true);
    expect(detectOptOut('Não estou interessado')).toBe(true);
  });

  it('não quer receber / parar de mandar / descadastrar', () => {
    expect(detectOptOut('não quero receber mensagens')).toBe(true);
    expect(detectOptOut('para de mandar mensagem')).toBe(true);
    expect(detectOptOut('não me mande mais nada')).toBe(true);
    expect(detectOptOut('quero descadastrar')).toBe(true);
    expect(detectOptOut('SAIR')).toBe(true);
    expect(detectOptOut('parar')).toBe(true);
  });

  it('NÃO dispara: "Não" do template é não-conheço, não recusa (28/12)', () => {
    expect(detectOptOut('Não')).toBe(false);
    expect(detectOptOut('não conheço')).toBe(false);
    expect(detectOptOut('ainda não tenho')).toBe(false);
    expect(detectOptOut('não baixei ainda')).toBe(false);
  });

  it('NÃO dispara em interesse positivo ou troca de opção', () => {
    expect(detectOptOut('tenho interesse sim')).toBe(false);
    expect(detectOptOut('não tenho interesse nesse, mas quero o outro')).toBe(false);
    expect(detectOptOut('quero assinar')).toBe(false);
    expect(detectOptOut('quanto custa?')).toBe(false);
  });

  it('resposta é a do atendimento encerrado', () => {
    expect(OPT_OUT_REPLY).toBe(
      'Tudo bem, obrigado por avisar! Atendimento encerrado. 😊'
    );
  });
});
