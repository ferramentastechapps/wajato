import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { formatPhoneWithDdi55 } from '@/lib/cineon-webhook';
import {
  type CineonSiteTrialInput,
  registerCineonSiteTrial,
} from '@/lib/cineon-trial-webhook';

interface RawTrialPayload {
  phone?: unknown;
  username?: unknown;
  app?: unknown;
  panel?: unknown;
  dns?: unknown;
  expiresAt?: unknown;
  referralCode?: unknown;
  source?: unknown;
}

function isValidWebhookSecret(
  headerValue: string | null,
  expectedSecret: string
): boolean {
  if (!headerValue || !expectedSecret) return false;
  const provided = Buffer.from(headerValue.trim(), 'utf8');
  const expected = Buffer.from(expectedSecret, 'utf8');
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

function optionalString(val: unknown): string | null {
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function authorizeWebhookRequest(req: Request): NextResponse | null {
  const secret = process.env.WAJATO_WEBHOOK_SECRET?.trim();
  if (!secret) {
    logger.error(
      '[CineON Trial Webhook] WAJATO_WEBHOOK_SECRET não configurado no servidor.'
    );
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    );
  }
  if (!isValidWebhookSecret(req.headers.get('x-webhook-secret'), secret)) {
    logger.warn('[CineON Trial Webhook] Segredo inválido ou ausente');
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    );
  }
  return null;
}

async function parseTrialPayload(
  req: Request
): Promise<{ data: CineonSiteTrialInput } | { errorResponse: NextResponse }> {
  let body: RawTrialPayload;
  try {
    body = (await req.json()) as RawTrialPayload;
  } catch {
    return {
      errorResponse: NextResponse.json(
        { ok: false, error: 'invalid_json' },
        { status: 400 }
      ),
    };
  }

  const rawPhone = typeof body?.phone === 'string' ? body.phone : '';
  const normPhone = formatPhoneWithDdi55(rawPhone);
  if (!normPhone || normPhone.length < 12) {
    return {
      errorResponse: NextResponse.json(
        { ok: false, error: 'invalid_phone' },
        { status: 400 }
      ),
    };
  }

  const username = optionalString(body?.username);
  if (!username) {
    return {
      errorResponse: NextResponse.json(
        { ok: false, error: 'invalid_username' },
        { status: 400 }
      ),
    };
  }

  return {
    data: {
      phone: normPhone,
      username,
      app: optionalString(body?.app),
      panel: optionalString(body?.panel),
      dns: optionalString(body?.dns),
      expiresAt: optionalString(body?.expiresAt),
      referralCode: optionalString(body?.referralCode),
      source: optionalString(body?.source) ?? 'site',
    },
  };
}

export async function POST(req: Request) {
  const authError = authorizeWebhookRequest(req);
  if (authError) return authError;

  const parsed = await parseTrialPayload(req);
  if ('errorResponse' in parsed) return parsed.errorResponse;

  try {
    const result = await registerCineonSiteTrial(parsed.data);
    return NextResponse.json(
      {
        ok: true,
        contactId: result.contactId,
        subscriptionId: result.subscriptionId,
        deduplicated: result.deduplicated,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    logger.error(
      '[CineON Trial Webhook] Erro ao registrar teste do site',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { ok: false, error: 'internal_error' },
      { status: 500 }
    );
  }
}
