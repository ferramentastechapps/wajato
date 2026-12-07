import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  getVapidPublicKey,
  removePushSubscription,
  savePushSubscription,
} from '@/lib/push';

interface SubscribePayload {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
  }
  return NextResponse.json({ publicKey: getVapidPublicKey() });
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = (await request
      .json()
      .catch(() => null)) as SubscribePayload | null;
    const endpoint = body?.endpoint;
    const p256dh = body?.keys?.p256dh;
    const auth = body?.keys?.auth;
    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { message: 'Subscription inválida' },
        { status: 400 }
      );
    }

    await savePushSubscription(
      user.id,
      { endpoint, keys: { p256dh, auth } },
      request.headers.get('user-agent')
    );
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    logger.error('[Push] Erro ao salvar subscription:', {
      error: err instanceof Error ? err.message : undefined,
    });
    return NextResponse.json(
      { message: 'Erro ao salvar subscription' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = (await request
      .json()
      .catch(() => null)) as SubscribePayload | null;
    if (body?.endpoint) {
      await removePushSubscription(body.endpoint);
    }
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    logger.error('[Push] Erro ao remover subscription:', {
      error: err instanceof Error ? err.message : undefined,
    });
    return NextResponse.json(
      { message: 'Erro ao remover subscription' },
      { status: 500 }
    );
  }
}
