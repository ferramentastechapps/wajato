import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { reconnectAllGatewayChips } from '@/lib/whatsapp/reconnect-gateway';

export async function POST() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }
    if (user.role === 'VIEWER') {
      return NextResponse.json(
        { message: 'Sem permissão para reconectar chips' },
        { status: 403 }
      );
    }

    const result = await reconnectAllGatewayChips();
    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Erro ao reconectar chips';
    logger.error('[ReconnectAll] Erro na reconexão em lote', { message });
    return NextResponse.json({ message }, { status: 500 });
  }
}
