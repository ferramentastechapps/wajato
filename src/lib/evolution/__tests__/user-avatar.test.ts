import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.EVOLUTION_API_KEY ||= 'test-key';
});

import { evolutionClient } from '../client';
import { fetchUserAvatar } from '../queries';

describe('fetchUserAvatar', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('busca avatar via Evolution Go /user/avatar com JID normalizado', async () => {
    const postSpy = vi.spyOn(evolutionClient, 'post').mockResolvedValueOnce({
      data: { data: { url: 'https://pps.whatsapp.net/avatar-123.jpg' } },
    });

    const url = await fetchUserAvatar('alanjota', '5516982099178');

    expect(url).toBe('https://pps.whatsapp.net/avatar-123.jpg');
    expect(postSpy).toHaveBeenCalledWith(
      '/user/avatar',
      { number: '5516982099178@s.whatsapp.net', preview: true },
      { headers: { apikey: 'wajato_token_alanjota' }, timeout: 4000 }
    );
  });

  it('normaliza JID com sufixo de device (:13@s.whatsapp.net)', async () => {
    const postSpy = vi.spyOn(evolutionClient, 'post').mockResolvedValueOnce({
      data: { data: { url: 'https://pps.whatsapp.net/avatar-device.jpg' } },
    });

    const url = await fetchUserAvatar(
      'alanjota',
      '5516982099178:13@s.whatsapp.net'
    );

    expect(url).toBe('https://pps.whatsapp.net/avatar-device.jpg');
    expect(postSpy).toHaveBeenCalledWith(
      '/user/avatar',
      { number: '5516982099178@s.whatsapp.net', preview: true },
      { headers: { apikey: 'wajato_token_alanjota' }, timeout: 4000 }
    );
  });

  it('faz fallback para Evolution Node quando /user/avatar retorna 404', async () => {
    const postSpy = vi
      .spyOn(evolutionClient, 'post')
      .mockRejectedValueOnce({ response: { status: 404 } })
      .mockResolvedValueOnce({
        data: { picture: 'https://pps.whatsapp.net/node-avatar.jpg' },
      });

    const url = await fetchUserAvatar('alanjota', '5516982099178');

    expect(url).toBe('https://pps.whatsapp.net/node-avatar.jpg');
    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      '/chat/fetchProfile/alanjota',
      { number: '5516982099178' },
      { timeout: 4000 }
    );
  });

  it('retorna null quando Evolution Go retorna erro 500 (sem foto)', async () => {
    vi.spyOn(evolutionClient, 'post').mockRejectedValueOnce({
      response: { status: 500 },
    });

    const url = await fetchUserAvatar('anaisa', '554198640729');

    expect(url).toBeNull();
  });
});
