import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { callLunaChatCompletions } from '../luna-ai';

describe('callLunaChatCompletions', () => {
  const originalBaseUrl = process.env.LUNA_BASE_URL;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.LUNA_BASE_URL = 'https://gpt.teamsoclo.site/v1';
  });

  afterEach(() => {
    process.env.LUNA_BASE_URL = originalBaseUrl;
  });

  it('faz 1 nova tentativa em AbortError e retorna o texto quando a segunda tentativa responde', async () => {
    const abortErr = new Error('This operation was aborted');
    abortErr.name = 'AbortError';

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(abortErr)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: 'Olá! Como posso ajudar?' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const out = await callLunaChatCompletions('sk-test', [
      { role: 'user', content: 'Oi' },
    ]);

    expect(out).toBe('Olá! Como posso ajudar?');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('faz 1 nova tentativa em HTTP 503 e não retenta em HTTP 400', async () => {
    const fetch503Mock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { message: 'system cpu overloaded' },
          }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: 'Recuperado' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const okOut = await callLunaChatCompletions('sk-test', [
      { role: 'user', content: 'Oi' },
    ]);
    expect(okOut).toBe('Recuperado');
    expect(fetch503Mock).toHaveBeenCalledTimes(2);

    vi.restoreAllMocks();
    const fetch400Mock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { message: 'invalid request' },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await expect(
      callLunaChatCompletions('sk-test', [{ role: 'user', content: 'Oi' }])
    ).rejects.toThrow('invalid request');
    expect(fetch400Mock).toHaveBeenCalledTimes(1);
  });
});
