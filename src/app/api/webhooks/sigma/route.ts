import { NextResponse } from 'next/server';
import { verifySigmaWebhook } from '@/lib/sigma/webhook';
import { WebhookEnvelope } from '@/lib/sigma/types';

/** Extrai os dados do cliente do payload do webhook (plano ou aninhado em data.customer). */
function customerFromPayload(data: Record<string, unknown>): Record<string, unknown> {
  const nested = data.customer;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return { ...data, ...(nested as Record<string, unknown>) };
  }
  return data;
}

/**
 * Next.js App Router POST handler for Sigma Reseller API Webhooks.
 * Header: X-Sigma-Signature: t=<timestamp>,v1=<hex>
 * Body: Raw JSON payload
 */
export async function POST(req: Request) {
  const secret = process.env.SIGMA_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[Sigma Webhook] SIGMA_WEBHOOK_SECRET is not configured in server environment.');
    return NextResponse.json({ error: 'webhook_secret_not_configured' }, { status: 500 });
  }

  const signatureHeader = req.headers.get('x-sigma-signature');
  const rawBody = await req.text();

  const isValid = verifySigmaWebhook(rawBody, signatureHeader, secret);
  if (!isValid) {
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 });
  }

  let envelope: WebhookEnvelope;
  try {
    envelope = JSON.parse(rawBody) as WebhookEnvelope;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  // Log receipt with event ID for idempotency/debugging
  console.log(`[Sigma Webhook] Received event "${envelope.event}" with ID "${envelope.id}" at ${envelope.occurred_at}`);

  // Processamento dos eventos que afetam assinaturas da CineON.
  // customer.renewed / customer_order.paid: o cliente pagou — atualiza a
  // assinatura para 'active' e manda a confirmação de pagamento no WhatsApp
  // (mesmo texto que o bot de terceiro do Painel Plus mandava).
  // customer.expired: marca a assinatura como vencida.
  // Os handlers nunca lançam erro: falha de processamento não derruba o 200.
  // Import dinâmico: o módulo de assinaturas carrega o evolutionApi (exige
  // EVOLUTION_API_KEY), e a rota precisa responder 200 mesmo sem ele
  // (ex.: teste de webhook, evento customer.created).
  if (envelope.event === 'customer.renewed' || envelope.event === 'customer_order.paid') {
    const customer = customerFromPayload(envelope.data);
    const username = customer.username;
    if (typeof username === 'string' && username) {
      const { recordPaidRenewal } = await import('@/lib/subscriptions');
      const planName =
        (typeof customer.package_name === 'string' ? customer.package_name : null) ??
        (typeof (customer.package as Record<string, unknown> | undefined)?.name === 'string'
          ? ((customer.package as Record<string, unknown>).name as string)
          : null);
      const connections =
        typeof customer.connections === 'number' ? customer.connections : null;
      await recordPaidRenewal({
        username,
        expiresAt: customer.expires_at,
        planName,
        connections,
        source: 'sigma',
      });
    } else {
      console.warn('[Sigma Webhook] Evento de pagamento sem username — ignorado', envelope.event);
    }
  } else if (envelope.event === 'customer.expired') {
    const customer = customerFromPayload(envelope.data);
    if (typeof customer.username === 'string' && customer.username) {
      const { recordExpiredFromSigma } = await import('@/lib/subscriptions');
      await recordExpiredFromSigma(customer.username);
    }
  }

  return NextResponse.json(
    {
      received: true,
      id: envelope.id,
      event: envelope.event,
    },
    { status: 200 }
  );
}
