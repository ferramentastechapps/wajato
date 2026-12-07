import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  deleteContactGroup,
  listContactGroups,
  updateContactGroup,
  upsertContactGroup,
} from '@/lib/repositories/contact-repository';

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

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const groups = await listContactGroups();
    return NextResponse.json({ success: true, groups });
  } catch (error: unknown) {
    logger.error('Erro ao listar grupos', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { name, description } = await request.json();
    if (!name) {
      return NextResponse.json(
        { message: 'O nome do grupo é obrigatório' },
        { status: 400 }
      );
    }

    const group = await upsertContactGroup(name, description);
    return NextResponse.json({ success: true, group });
  } catch (error: unknown) {
    logger.error('Erro ao criar grupo', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { message: 'ID do grupo não informado' },
        { status: 400 }
      );
    }

    const { name, description } = await request.json();
    if (!name) {
      return NextResponse.json(
        { message: 'Nome do grupo é obrigatório' },
        { status: 400 }
      );
    }

    const group = await updateContactGroup(id, name, description);
    return NextResponse.json({ success: true, group });
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002') {
      return NextResponse.json(
        { message: 'Já existe um grupo com este nome' },
        { status: 409 }
      );
    }
    if (code === 'P2025') {
      return NextResponse.json(
        { message: 'Grupo não encontrado' },
        { status: 404 }
      );
    }
    logger.error('Erro ao atualizar grupo', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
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

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { message: 'ID do grupo não informado' },
        { status: 400 }
      );
    }

    await deleteContactGroup(id);
    return NextResponse.json({
      success: true,
      message: 'Grupo excluído com sucesso',
    });
  } catch (error: unknown) {
    logger.error('Erro ao excluir grupo', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
