import { NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { handleMessagesUpsertEvent } from '@/lib/webhook/inbound-message-handler';
import {
  handleConnectionUpdateEvent,
  handleGoReceiptEvent,
  handleMessagesUpdateEvent,
  handleQrTimeoutOrLogoutEvent,
} from '@/lib/webhook/status-event-handlers';
import type { EvolutionWebhookPayload } from '@/lib/webhook/types';

async function dispatchWebhookEvent(
  eventUpper: string,
  payload: EvolutionWebhookPayload,
  data: EvolutionWebhookPayload['data']
): Promise<void> {
  if (eventUpper === 'MESSAGES_UPSERT' || eventUpper === 'MESSAGE') {
    await handleMessagesUpsertEvent(payload, data);
    return;
  }
  if (eventUpper === 'RECEIPT') {
    await handleGoReceiptEvent(payload, data);
    return;
  }
  if (eventUpper === 'MESSAGES_UPDATE' || eventUpper === 'SEND_MESSAGE') {
    await handleMessagesUpdateEvent(payload, data);
    return;
  }
  if (['CONNECTION_UPDATE', 'CONNECTED', 'DISCONNECTED'].includes(eventUpper)) {
    await handleConnectionUpdateEvent(eventUpper, payload, data);
    return;
  }
  if (eventUpper === 'QRTIMEOUT' || eventUpper === 'LOGGEDOUT') {
    await handleQrTimeoutOrLogoutEvent(eventUpper, payload, data);
  }
}

/**
 * Endpoint principal de webhooks da Evolution API (mensagens, recibos, ACKs e conexão).
 */
export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as EvolutionWebhookPayload;
    const { event, data } = payload;

    logger.info(`[Webhook] Evento recebido: ${event}`);
    logger.debug('[Webhook Payload Full]', { payload });

    const eventUpper = String(event).toUpperCase().replace('.', '_');
    await dispatchWebhookEvent(eventUpper, payload, data);

    return NextResponse.json({ status: 'ok' });
  } catch (error: unknown) {
    logger.error(
      'Erro ao processar webhook:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json({
      status: 'ignored',
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
