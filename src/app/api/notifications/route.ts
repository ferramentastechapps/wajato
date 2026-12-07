import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { fetchNotificationsSince } from '@/lib/repositories/ops-repository';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const cookieStore = await cookies();
    const lastClearedStr = cookieStore.get(
      'last_cleared_notifications_at'
    )?.value;
    const lastCleared = lastClearedStr
      ? new Date(lastClearedStr)
      : new Date(Date.now() - 4 * 60 * 60 * 1000);

    const notifications = await fetchNotificationsSince(lastCleared);
    return NextResponse.json({ success: true, notifications });
  } catch (error: unknown) {
    logger.error(
      'Erro ao buscar notificações:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const cookieStore = await cookies();
    cookieStore.set('last_cleared_notifications_at', new Date().toISOString(), {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      httpOnly: true,
      sameSite: 'lax',
    });

    return NextResponse.json({
      success: true,
      message: 'Notificações limpas com sucesso',
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao limpar notificações:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
