import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { moveContactsToGroupRecord } from '@/lib/repositories/contact-repository';

/**
 * PATCH /api/contacts/move-group
 * Body: { ids: string[], groupId: string | null }
 * Move uma lista de contatos para um grupo (ou remove do grupo se groupId for null)
 */
export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { ids, groupId } = await request.json();
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { message: 'Lista de IDs é obrigatória' },
        { status: 400 }
      );
    }

    const result = await moveContactsToGroupRecord(ids, groupId ?? null);
    if (result.notFound) {
      return NextResponse.json(
        { message: 'Grupo não encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      updated: result.count,
      message: `${result.count} contato(s) movido(s) com sucesso.`,
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao mover contatos',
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
