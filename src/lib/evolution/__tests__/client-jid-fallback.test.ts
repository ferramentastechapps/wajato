import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.hoisted(() => {
  process.env.EVOLUTION_API_KEY ||= 'test-key';
});

import { evolutionClient, postEvolutionGoWithJidFallback } from '../client';

describe('postEvolutionGoWithJidFallback', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('envia com formatJid: false primeiro e retorna na primeira tentativa', async () => {
    const postSpy = vi
      .spyOn(evolutionClient, 'post')
      .mockResolvedValueOnce({ data: { ok: true } });

    const res = await postEvolutionGoWithJidFallback(
      '/send/text',
      { number: '5591933003969', text: 'oi' },
      'wajato_token_bernardo'
    );

    expect(res).toEqual({ ok: true });
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith(
      '/send/text',
      { number: '5591933003969', text: 'oi', formatJid: false },
      { headers: { apikey: 'wajato_token_bernardo' } }
    );
  });

  it('faz fallback para formatJid: true quando número não está registrado com 9º dígito', async () => {
    const notRegErr = {
      response: {
        status: 400,
        data: {
          error:
            'number +5591981883236@s.whatsapp.net is not registered on WhatsApp',
        },
      },
    };
    const postSpy = vi
      .spyOn(evolutionClient, 'post')
      .mockRejectedValueOnce(notRegErr)
      .mockResolvedValueOnce({ data: { ok: 'fallback' } });

    const res = await postEvolutionGoWithJidFallback(
      '/send/text',
      { number: '5591981883236', text: 'oi' },
      'wajato_token_bernardo'
    );

    expect(res).toEqual({ ok: 'fallback' });
    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      '/send/text',
      { number: '5591981883236', text: 'oi', formatJid: true },
      { headers: { apikey: 'wajato_token_bernardo' } }
    );
  });

  it('não faz retry em erro 404 para preservar fallback do Evolution Node', async () => {
    const err404 = {
      response: {
        status: 404,
        data: { error: '404 page not found' },
      },
    };
    const postSpy = vi
      .spyOn(evolutionClient, 'post')
      .mockRejectedValueOnce(err404);

    await expect(
      postEvolutionGoWithJidFallback(
        '/send/text',
        { number: '5591933003969', text: 'oi' },
        'wajato_token_bernardo'
      )
    ).rejects.toBe(err404);

    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it('não faz retry quando erro não é de número não registrado', async () => {
    const err500 = {
      response: {
        status: 500,
        data: { error: 'connection closed' },
      },
    };
    const postSpy = vi
      .spyOn(evolutionClient, 'post')
      .mockRejectedValueOnce(err500);

    await expect(
      postEvolutionGoWithJidFallback(
        '/send/text',
        { number: '5591933003969', text: 'oi' },
        'wajato_token_bernardo'
      )
    ).rejects.toBe(err500);

    expect(postSpy).toHaveBeenCalledTimes(1);
  });
});
