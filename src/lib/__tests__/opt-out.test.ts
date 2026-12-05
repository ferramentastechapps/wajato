import { describe, it, expect } from 'vitest';
import { detectOptOutRequest } from '../opt-out';

describe('detectOptOutRequest', () => {
  it('detecta o caso real da cliente Helo (verbo "retirar" + contexto)', () => {
    expect(
      detectOptOutRequest('É melhor retirar msm, pq n dei meu número a ninguém')
    ).toBe(true);
  });

  it('detecta palavra única como mensagem inteira', () => {
    expect(detectOptOutRequest('sair')).toBe(true);
    expect(detectOptOutRequest('SAIR')).toBe(true);
    expect(detectOptOutRequest('parar')).toBe(true);
  });

  it('detecta frases fortes em qualquer posição da mensagem', () => {
    expect(detectOptOutRequest('não quero mais receber mensagens')).toBe(true);
    expect(detectOptOutRequest('pode parar de me mandar mensagem')).toBe(true);
    expect(detectOptOutRequest('me tira dessa lista por favor')).toBe(true);
    expect(detectOptOutRequest('Não quero receber mais nada')).toBe(true);
  });

  it('detecta verbo de remoção acompanhado de contexto', () => {
    expect(detectOptOutRequest('pode excluir meu número da lista')).toBe(true);
    expect(detectOptOutRequest('apaga meu contato')).toBe(true);
  });

  it('não confunde "cancelar" no meio de uma conversa comum', () => {
    expect(detectOptOutRequest('quero cancelar meu plano')).toBe(false);
  });

  it('não marca verbo de remoção sem contexto de lista/número', () => {
    expect(detectOptOutRequest('vou retirar o aparelho amanhã')).toBe(false);
  });

  it('não marca "sair" como plano futuro', () => {
    expect(detectOptOutRequest('vou sair amanhã, te aviso')).toBe(false);
  });

  it('ignora mensagens comuns e vazias', () => {
    expect(detectOptOutRequest('oi, tudo bem?')).toBe(false);
    expect(detectOptOutRequest('')).toBe(false);
  });
});
