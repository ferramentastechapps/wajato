import { logger } from './logger';

const DEFAULT_RETRY_DELAY_MS = 3000;
const REQUEST_TIMEOUT_MS = 10_000;

export interface CineonActivationPayload {
  phone: string;
  status: 'active';
  subscriptionId: string;
  referralCode?: string;
}

export interface NotifyCineonOptions {
  retryDelayMs?: number;
}

type PostOutcome =
  { ok: true; status: number } | { ok: false; status?: number; error: string };

/**
 * Normaliza o telefone do assinante para dígitos apenas, garantindo DDI 55.
 */
export function formatPhoneWithDdi55(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (
    digits.startsWith('55') &&
    (digits.length === 12 || digits.length === 13)
  ) {
    return digits;
  }
  if (
    !digits.startsWith('55') ||
    digits.length === 10 ||
    digits.length === 11
  ) {
    return `55${digits}`;
  }
  return digits;
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postCineonWebhook(
  url: string,
  secret: string,
  payload: CineonActivationPayload
): Promise<PostOutcome> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': secret,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (res.ok) {
      return { ok: true, status: res.status };
    }
    const responseText = await res.text().catch(() => '');
    return {
      ok: false,
      status: res.status,
      error: `HTTP ${res.status}${responseText ? `: ${responseText.slice(0, 200)}` : ''}`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function sendWithSingleRetry(
  url: string,
  secret: string,
  payload: CineonActivationPayload,
  retryDelayMs: number
): Promise<boolean> {
  const first = await postCineonWebhook(url, secret, payload);
  if (first.ok) {
    logger.info('[CineON Webhook] Assinatura ativa notificada com sucesso', {
      subscriptionId: payload.subscriptionId,
      phone: payload.phone,
      referralCode: payload.referralCode ?? null,
      statusCode: first.status,
    });
    return true;
  }

  logger.warn(
    '[CineON Webhook] Falha ao notificar CineON (tentativa 1/2) — tentando novamente em breve',
    {
      subscriptionId: payload.subscriptionId,
      phone: payload.phone,
      referralCode: payload.referralCode ?? null,
      statusCode: first.status,
      error: first.error,
      retryDelayMs,
    }
  );

  await delay(retryDelayMs);

  const retry = await postCineonWebhook(url, secret, payload);
  if (retry.ok) {
    logger.info(
      '[CineON Webhook] Assinatura ativa notificada com sucesso na nova tentativa (2/2)',
      {
        subscriptionId: payload.subscriptionId,
        phone: payload.phone,
        referralCode: payload.referralCode ?? null,
        statusCode: retry.status,
      }
    );
    return true;
  }

  logger.error(
    '[CineON Webhook] Falha definitiva ao notificar CineON após nova tentativa (2/2)',
    {
      subscriptionId: payload.subscriptionId,
      phone: payload.phone,
      referralCode: payload.referralCode ?? null,
      statusCode: retry.status,
      error: retry.error,
    }
  );
  return false;
}

/**
 * Notifica o CineON quando uma Subscription passa para status "active".
 * Nunca lança exceção; em caso de falha na 1ª tentativa, registra log e tenta
 * novamente 1x após alguns segundos.
 */
export async function notifyCineonSubscriptionActivated(
  params: {
    subscriptionId: string;
    phone: string;
    referralCode?: string | null;
  },
  options?: NotifyCineonOptions
): Promise<boolean> {
  const url = process.env.CINEON_WEBHOOK_URL?.trim();
  const secret = process.env.WAJATO_WEBHOOK_SECRET?.trim();
  if (!url || !secret) {
    logger.warn(
      '[CineON Webhook] CINEON_WEBHOOK_URL ou WAJATO_WEBHOOK_SECRET não configurados — notificação ignorada',
      {
        subscriptionId: params.subscriptionId,
        hasUrl: Boolean(url),
        hasSecret: Boolean(secret),
      }
    );
    return false;
  }

  const normalizedPhone = formatPhoneWithDdi55(params.phone);
  if (!normalizedPhone || !params.subscriptionId) {
    logger.warn(
      '[CineON Webhook] Telefone ou subscriptionId inválido — notificação ignorada',
      { subscriptionId: params.subscriptionId, phone: params.phone }
    );
    return false;
  }

  const cleanReferralCode = params.referralCode?.trim();
  const retryDelayMs = options?.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  return sendWithSingleRetry(
    url,
    secret,
    {
      phone: normalizedPhone,
      status: 'active',
      subscriptionId: params.subscriptionId,
      ...(cleanReferralCode ? { referralCode: cleanReferralCode } : {}),
    },
    retryDelayMs
  );
}
