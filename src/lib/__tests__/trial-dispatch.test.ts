import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildTrialCopyButtons,
  extractTrialButtonDescription,
  sendTrialMessageWithCopyButtons,
} from '../trial-dispatch';
import { evolutionApi } from '../evolution';

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendButtonMessage: vi.fn(),
    sendTextMessage: vi.fn(),
  },
}));

describe('trial-dispatch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('gera metadados apenas para Código, Usuário e Senha (nunca para vencimento)', () => {
    const buttons = buildTrialCopyButtons({
      serverCode: 'slim',
      dns: 'http://dns.exemplo',
      hideDns: true,
      username: '987555569',
      password: '415727621',
    });

    expect(buttons).toEqual([
      {
        type: 'copy',
        displayText: 'Copiar Código',
        copyCode: 'slim',
        id: 'copy_code',
      },
      {
        type: 'copy',
        displayText: 'Copiar Usuário',
        copyCode: '987555569',
        id: 'copy_user',
      },
      {
        type: 'copy',
        displayText: 'Copiar Senha',
        copyCode: '415727621',
        id: 'copy_pass',
      },
    ]);
  });

  it('usa URL/DNS quando não há código do servidor e hideDns=false', () => {
    const buttons = buildTrialCopyButtons({
      dns: 'http://tv.teste:8080',
      hideDns: false,
      username: 'user1',
      password: 'pass1',
    });

    expect(buttons.map((b) => b.displayText)).toEqual([
      'Copiar URL / DNS',
      'Copiar Usuário',
      'Copiar Senha',
    ]);
    expect(buttons[0].copyCode).toBe('http://tv.teste:8080');
  });

  it('remove cabeçalho duplicado ao extrair descrição do teste', () => {
    const msg =
      '✅ *Seu teste grátis está liberado!*\n🗓️ *Vencimento:* 19/12/2026 01:18:31\n\n*Preencha o ZUXO Player conforme abaixo:*\n*Código:* slim\n*Usuário:* 123\n*Senha:* 456';
    const desc = extractTrialButtonDescription(msg);
    expect(desc.startsWith('🗓️ *Vencimento:*')).toBe(true);
    expect(desc).toContain('*Usuário:* 123');
  });

  it('envia via sendTextMessage sem chamar /send/button (evita erro 473)', async () => {
    vi.mocked(evolutionApi.sendTextMessage).mockResolvedValueOnce({
      key: { id: 'txt-msg-1' },
    });

    const message =
      '✅ *Seu teste grátis está liberado!*\n🗓️ *Vencimento:* 19/12/2026 01:18:31\n\n*Preencha o ZUXO Player conforme abaixo:*\n*Código:* slim\n*Usuário:* 111\n*Senha:* 222';

    await sendTrialMessageWithCopyButtons({
      instanceName: 'diogo',
      target: '5511999999999',
      message,
      data: {
        serverCode: 'slim',
        username: '111',
        password: '222',
        hideDns: true,
      },
      delay: 1000,
    });

    expect(evolutionApi.sendButtonMessage).not.toHaveBeenCalled();
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'diogo',
      '5511999999999',
      message,
      1000
    );
  });
});
