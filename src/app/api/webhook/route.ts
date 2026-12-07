import { NextResponse } from 'next/server';
import { handleMessagesUpsertEvent } from '@/lib/webhook/inbound-message-handler';
import {
  handleConnectionUpdateEvent,
  handleGoReceiptEvent,
  handleMessagesUpdateEvent,
  handleQrTimeoutOrLogoutEvent,
} from '@/lib/webhook/status-event-handlers';

/**
 * Endpoint principal de webhooks da Evolution API (mensagens, recibos, ACKs e conexão).
 */
export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const { event, data } = payload;

    console.log(`[Webhook] Evento recebido: ${event}`);
    console.log(`[Webhook Payload Full]`, JSON.stringify(payload, null, 2));

    const eventUpper = String(event).toUpperCase().replace('.', '_');

    if (eventUpper === 'MESSAGES_UPSERT' || eventUpper === 'MESSAGE') {
      await handleMessagesUpsertEvent(payload, data);
    }

    if (eventUpper === 'RECEIPT') {
      await handleGoReceiptEvent(payload, data);
    }

    if (eventUpper === 'MESSAGES_UPDATE' || eventUpper === 'SEND_MESSAGE') {
      await handleMessagesUpdateEvent(payload, data);
    }

    if (
      eventUpper === 'CONNECTION_UPDATE' ||
      eventUpper === 'CONNECTED' ||
      eventUpper === 'DISCONNECTED'
    ) {
      await handleConnectionUpdateEvent(eventUpper, payload, data);
    }

    if (eventUpper === 'QRTIMEOUT' || eventUpper === 'LOGGEDOUT') {
      await handleQrTimeoutOrLogoutEvent(eventUpper, payload, data);
    }

    return NextResponse.json({ status: 'ok' });
  } catch (error: any) {
    console.error('Erro ao processar webhook:', error);
    return NextResponse.json({ status: 'ignored', error: error.message });
  }
}
