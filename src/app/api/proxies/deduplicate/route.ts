import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { deduplicateProxies } from '@/lib/proxy-deduplicate';

export async function POST() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }
    if (user.role === 'VIEWER') {
      return NextResponse.json(
        { message: 'Sem permissão para gerenciar proxies' },
        { status: 403 }
      );
    }

    const result = await deduplicateProxies();
    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao remover proxies repetidos:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro interno' },
      { status: 500 }
    );
  }
}
