import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  getVapidPublicKey,
  savePushSubscription,
  removePushSubscription,
} from '@/lib/push';

/**
 * Web Push (PWA):
 *  GET    → devolve a chave pública VAPID pro navegador inscrever o aparelho
 *  POST   → salva a subscription do usuário logado (um registro por aparelho)
 *  DELETE → remove a subscription (desativar notificações neste aparelho)
 */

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

    const body = await request.json().catch(() => null);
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
  } catch (err: any) {
    console.error('[Push] Erro ao salvar subscription:', err?.message);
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

    const body = await request.json().catch(() => null);
    if (body?.endpoint) {
      await removePushSubscription(body.endpoint);
    }
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('[Push] Erro ao remover subscription:', err?.message);
    return NextResponse.json(
      { message: 'Erro ao remover subscription' },
      { status: 500 }
    );
  }
}
