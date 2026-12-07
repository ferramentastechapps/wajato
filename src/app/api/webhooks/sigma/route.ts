import { NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { WebhookEnvelope } from '@/lib/sigma/types';
import { verifySigmaWebhook } from '@/lib/sigma/webhook';

function customerFromPayload(
  data: Record<string, unknown>
): Record<string, unknown> {
  const nested = data.customer;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return { ...data, ...(nested as Record<string, unknown>) };
  }
  return data;
}

function extractSigmaPlanName(
  customer: Record<string, unknown>
): string | null {
  if (typeof customer.package_name === 'string') return customer.package_name;
  const pkg = customer.package as Record<string, unknown> | undefined;
  return typeof pkg?.name === 'string' ? pkg.name : null;
}

async function processSigmaWebhookEvent(
  envelope: WebhookEnvelope
): Promise<void> {
  const customer = customerFromPayload(envelope.data);
  const username = customer.username;

  if (
    envelope.event === 'customer.renewed' ||
    envelope.event === 'customer_order.paid'
  ) {
    if (typeof username !== 'string' || !username) {
      logger.warn(
        '[Sigma Webhook] Evento de pagamento sem username — ignorado',
        {
          event: envelope.event,
        }
      );
      return;
    }
    const { recordPaidRenewal } = await import('@/lib/subscriptions');
    await recordPaidRenewal({
      username,
      expiresAt: customer.expires_at,
      planName: extractSigmaPlanName(customer),
      connections:
        typeof customer.connections === 'number' ? customer.connections : null,
      source: 'sigma',
    });
    return;
  }

  if (
    envelope.event === 'customer.expired' &&
    typeof username === 'string' &&
    username
  ) {
    const { recordExpiredFromSigma } = await import('@/lib/subscriptions');
    await recordExpiredFromSigma(username);
  }
}

export async function POST(req: Request) {
  const secret = process.env.SIGMA_WEBHOOK_SECRET;
  if (!secret) {
    logger.error(
      '[Sigma Webhook] SIGMA_WEBHOOK_SECRET is not configured in server environment.'
    );
    return NextResponse.json(
      { error: 'webhook_secret_not_configured' },
      { status: 500 }
    );
  }

  const signatureHeader = req.headers.get('x-sigma-signature');
  const rawBody = await req.text();

  if (!verifySigmaWebhook(rawBody, signatureHeader, secret)) {
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 });
  }

  let envelope: WebhookEnvelope;
  try {
    envelope = JSON.parse(rawBody) as WebhookEnvelope;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  logger.info(
    `[Sigma Webhook] Received event "${envelope.event}" with ID "${envelope.id}" at ${envelope.occurred_at}`
  );

  await processSigmaWebhookEvent(envelope);

  return NextResponse.json(
    { received: true, id: envelope.id, event: envelope.event },
    { status: 200 }
  );
}
