import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  findContactNotesWithLogs,
  updateContactNotes,
} from '@/lib/repositories/contact-repository';

interface RouteParams {
  params: Promise<{ id: string }>;
}

function toErrorMeta(err: unknown): Record<string, unknown> {
  return err instanceof Error
    ? { message: err.message }
    : { error: String(err) };
}

function getPrismaErrorCode(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code);
  }
  return undefined;
}

/**
 * PATCH /api/contacts/[id]/notes
 * Body: { notes: string }
 * Atualiza as notas/anotações de um contato específico
 */
export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const { notes } = await request.json();
    const contact = await updateContactNotes(id, notes ?? null);
    return NextResponse.json({ success: true, contact });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === 'P2025') {
      return NextResponse.json(
        { message: 'Contato não encontrado' },
        { status: 404 }
      );
    }
    logger.error('Erro ao salvar notas do contato', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/contacts/[id]/notes
 * Retorna as notas e o histórico de mensagens enviadas ao contato
 */
export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const contact = await findContactNotesWithLogs(id);
    if (!contact) {
      return NextResponse.json(
        { message: 'Contato não encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, contact });
  } catch (error: unknown) {
    logger.error('Erro ao buscar notas do contato', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
