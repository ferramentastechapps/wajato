import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  findInstanceByName,
  logoutInstanceRecordByName,
} from '@/lib/repositories/whatsapp-repository';

type Params = { params: Promise<{ name: string }> };

export async function POST(_req: Request, { params }: Params) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { name } = await params;
    const dbInst = await findInstanceByName(name);
    if (!dbInst) {
      return NextResponse.json(
        { error: 'Instância não encontrada' },
        { status: 404 }
      );
    }

    try {
      await evolutionApi.logoutInstance(name);
    } catch (err: unknown) {
      logger.warn(
        `Erro ao tentar fazer logout da instância ${name} na Evolution API`,
        { message: err instanceof Error ? err.message : String(err) }
      );
    }

    const updated = await logoutInstanceRecordByName(name);
    return NextResponse.json({
      success: true,
      message: 'Instância desconectada com sucesso.',
      instance: updated,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    logger.error('Erro ao efetuar logout da instância', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
