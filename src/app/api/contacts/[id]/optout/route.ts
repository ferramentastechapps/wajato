import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { toggleContactOptOutRecord } from '@/lib/repositories/contact-repository';
import { advanceContactCrmStage } from '@/lib/crm-pipeline';

// PATCH /api/contacts/[id]/optout
// Alterna o status de opt-out de um contato específico
export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const result = await toggleContactOptOutRecord(id);
    if (!result) {
      return NextResponse.json(
        { message: 'Contato não encontrado' },
        { status: 404 }
      );
    }

    const { newOptOut, updated } = result;
    await advanceContactCrmStage({
      contactId: id,
      targetRole: newOptOut ? 'LOST' : 'REPLIED',
      force: true,
    });
    return NextResponse.json({
      success: true,
      optOut: updated.optOut,
      optOutAt: updated.optOutAt,
      message: newOptOut
        ? 'Contato marcado como opt-out (não receberá mais mensagens).'
        : 'Opt-out removido. Contato voltará a receber mensagens.',
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao alterar opt-out',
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
