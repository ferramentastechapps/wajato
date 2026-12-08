import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import { updateInstanceSyncOnly } from '@/lib/repositories/whatsapp-repository';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { name: instanceName } = await params;
    const status = await evolutionApi.getConnectionState(instanceName);
    await updateInstanceSyncOnly(instanceName, status);

    logger.info(`[Sync] Instância ${instanceName} sincronizada: ${status}`);

    return NextResponse.json({
      success: true,
      status,
      message: `Status atualizado para ${status}`,
    });
  } catch (error: unknown) {
    logger.error('[Sync] Erro ao sincronizar instância', {
      message: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { message: 'Erro ao sincronizar status da instância' },
      { status: 500 }
    );
  }
}
