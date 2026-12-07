import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
  }

  const { name } = await params;

  try {
    const rawGroups = await evolutionApi.fetchGroups(name);
    const groups = rawGroups
      .map((g) => ({
        id: String(g.id || g.jid || ''),
        subject: String(g.subject || g.name || 'Sem nome'),
      }))
      .filter((g) => g.id.endsWith('@g.us'));

    return NextResponse.json({ success: true, groups });
  } catch (error: unknown) {
    logger.error(`[groups-fetch] Erro ao buscar grupos para ${name}`, {
      message: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      {
        success: false,
        error: 'Erro ao buscar grupos da instância no Evolution API',
      },
      { status: 500 }
    );
  }
}
