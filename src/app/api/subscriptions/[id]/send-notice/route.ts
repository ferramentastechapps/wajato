import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { sendManualSubscriptionNotice } from '@/lib/subscriptions-warnings';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const outcome = await sendManualSubscriptionNotice(id);

    if (outcome.result === 'not_found') {
      return NextResponse.json(
        { message: 'Assinatura não encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, ...outcome });
  } catch (error: unknown) {
    logger.error(
      'Erro ao enviar aviso manual da assinatura:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
