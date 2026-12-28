import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { listConnectedChipsPreDisconnectionRisks } from '@/lib/chip-pre-disconnect-alert';
import { logger } from '@/lib/logger';
import { listChipDisconnectionAnalyses } from '@/lib/repositories/disconnection-analysis-repository';

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const instanceName = searchParams.get('instanceName')?.trim() || undefined;
    const rawLimit = Number(searchParams.get('limit') || '100');
    const limit = Number.isFinite(rawLimit) ? rawLimit : 100;
    const companyId = user.role !== 'ADMIN' ? user.companyId : undefined;

    const [data, predictiveRisks] = await Promise.all([
      listChipDisconnectionAnalyses({
        instanceName,
        companyId,
        limit,
      }),
      listConnectedChipsPreDisconnectionRisks({
        instanceName,
        companyId,
      }).catch(() => []),
    ]);

    return NextResponse.json({ ...data, predictiveRisks });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    logger.error('Erro ao listar análises de desconexão', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
