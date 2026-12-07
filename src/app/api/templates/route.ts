import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  deleteTemplateRecord,
  listTemplates,
  upsertTemplateRecord,
} from '@/lib/repositories/template-repository';
import { templateSchema } from '@/lib/validation';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const templates = await listTemplates();
    return NextResponse.json({ success: true, templates });
  } catch (error: unknown) {
    logger.error(
      'Erro ao listar templates:',
      error instanceof Error ? error : { error: String(error) }
    );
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

    const body = (await request.json()) as unknown;
    const result = templateSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const template = await upsertTemplateRecord(result.data);
    return NextResponse.json({ success: true, template });
  } catch (error: unknown) {
    logger.error(
      'Erro ao salvar template:',
      error instanceof Error ? error : { error: String(error) }
    );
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
        { message: 'ID do template não informado' },
        { status: 400 }
      );
    }

    await deleteTemplateRecord(id);
    return NextResponse.json({ success: true, message: 'Template excluído' });
  } catch (error: unknown) {
    logger.error(
      'Erro ao excluir template:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
