import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  formatPhoneWithDdi55,
  notifyCineonSubscriptionActivated,
} from '../cineon-webhook';
import { logger } from '../logger';

describe('formatPhoneWithDdi55', () => {
  it('remove não-dígitos e garante prefixo 55', () => {
    expect(formatPhoneWithDdi55('(11) 98707-2081')).toBe('5511987072081');
    expect(formatPhoneWithDdi55('11987072081')).toBe('5511987072081');
    expect(formatPhoneWithDdi55('5511987072081')).toBe('5511987072081');
    expect(formatPhoneWithDdi55('551198707208')).toBe('551198707208');
    expect(formatPhoneWithDdi55('55999998888')).toBe('5555999998888');
    expect(formatPhoneWithDdi55('')).toBe('');
  });
});

describe('notifyCineonSubscriptionActivated', () => {
  const originalUrl = process.env.CINEON_WEBHOOK_URL;
  const originalSecret = process.env.WAJATO_WEBHOOK_SECRET;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.CINEON_WEBHOOK_URL =
      'https://cineon.ftech-apps.com.br/api/webhooks/wajato-subscription';
    process.env.WAJATO_WEBHOOK_SECRET = 'test-secret-123';
  });

  afterEach(() => {
    if (originalUrl === undefined) delete process.env.CINEON_WEBHOOK_URL;
    else process.env.CINEON_WEBHOOK_URL = originalUrl;

    if (originalSecret === undefined) delete process.env.WAJATO_WEBHOOK_SECRET;
    else process.env.WAJATO_WEBHOOK_SECRET = originalSecret;

    globalThis.fetch = originalFetch;
  });

  it('ignora sem lançar erro quando CINEON_WEBHOOK_URL ou WAJATO_WEBHOOK_SECRET faltam', async () => {
    delete process.env.WAJATO_WEBHOOK_SECRET;
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => {});

    const ok = await notifyCineonSubscriptionActivated(
      { subscriptionId: 'sub-1', phone: '11999998888' },
      { retryDelayMs: 0 }
    );

    expect(ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
  });

  it('envia POST com header x-webhook-secret e payload esperado', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const infoSpy = vi.spyOn(logger, 'info').mockImplementation(() => {});

    const ok = await notifyCineonSubscriptionActivated(
      { subscriptionId: 'sub-123', phone: '(16) 99999-0000' },
      { retryDelayMs: 0 }
    );

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://cineon.ftech-apps.com.br/api/webhooks/wajato-subscription',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': 'test-secret-123',
        },
        body: JSON.stringify({
          phone: '5516999990000',
          status: 'active',
          subscriptionId: 'sub-123',
        }),
      })
    );
    expect(infoSpy).toHaveBeenCalled();
  });

  it('inclui referralCode no payload quando fornecido e omite quando ausente', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('OK', { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    vi.spyOn(logger, 'info').mockImplementation(() => {});

    const ok = await notifyCineonSubscriptionActivated(
      {
        subscriptionId: 'sub-ref',
        phone: '16999990000',
        referralCode: 'ABC123',
      },
      { retryDelayMs: 0 }
    );

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://cineon.ftech-apps.com.br/api/webhooks/wajato-subscription',
      expect.objectContaining({
        body: JSON.stringify({
          phone: '5516999990000',
          status: 'active',
          subscriptionId: 'sub-ref',
          referralCode: 'ABC123',
        }),
      })
    );
  });

  it('registra falha e tenta novamente 1x quando a primeira tentativa falha', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Erro temporário', { status: 502 }))
      .mockResolvedValueOnce(new Response('OK', { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    const infoSpy = vi.spyOn(logger, 'info').mockImplementation(() => {});

    const ok = await notifyCineonSubscriptionActivated(
      { subscriptionId: 'sub-retry', phone: '5516999991111' },
      { retryDelayMs: 0 }
    );

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(infoSpy).toHaveBeenCalledTimes(1);
  });

  it('registra erro definitivo e retorna false sem lançar se as 2 tentativas falharem', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});

    const ok = await notifyCineonSubscriptionActivated(
      { subscriptionId: 'sub-fail', phone: '5516999992222' },
      { retryDelayMs: 0 }
    );

    expect(ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });
});
