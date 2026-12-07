import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';

interface GroupSizeCandidate {
  id: string;
  subject?: string;
  desc?: string | null;
  size?: number | null;
  participants?: unknown[];
}

/**
 * GET /api/contacts/whatsapp-groups?instanceName=xxx
 *
 * Retorna a lista de grupos do WhatsApp em que a instância está participando.
 * Não inclui participantes para manter a resposta rápida (listagem inicial).
 */
export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const instanceName = searchParams.get('instanceName');

    if (!instanceName) {
      return NextResponse.json(
        { message: 'O parâmetro instanceName é obrigatório' },
        { status: 400 }
      );
    }

    const state = await evolutionApi.getConnectionState(instanceName);
    if (state !== 'CONNECTED') {
      return NextResponse.json(
        {
          message: `A instância "${instanceName}" não está conectada (estado atual: ${state})`,
        },
        { status: 422 }
      );
    }

    const groups = (await evolutionApi.fetchGroups(
      instanceName
    )) as GroupSizeCandidate[];

    const normalized = groups
      .map((g) => ({
        id: g.id,
        subject: g.subject || g.id,
        desc: g.desc || null,
        size: g.size ?? g.participants?.length ?? null,
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject, 'pt'));

    return NextResponse.json({ success: true, groups: normalized });
  } catch (error: unknown) {
    logger.error(
      'Erro ao listar grupos WhatsApp',
      error instanceof Error
        ? { message: error.message }
        : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
