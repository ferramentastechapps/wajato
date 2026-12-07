import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  findInstanceByStatusForGlobal,
  markInstanceDisconnectedByName,
} from '@/lib/repositories/whatsapp-repository';

const INSTANCE_NAME = process.env.EVOLUTION_INSTANCE_NAME || 'wajato-session';

type ConnectionStatus = 'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED';

async function resolveGatewayStatus(): Promise<ConnectionStatus | null> {
  try {
    const instances = await evolutionApi.fetchInstances();
    if (!Array.isArray(instances) || instances.length === 0) return null;
    if (instances.some((i) => i.connectionStatus === 'open')) {
      return 'CONNECTED';
    }
    if (instances.some((i) => i.connectionStatus === 'connecting')) {
      return 'INITIALIZING';
    }
    return 'DISCONNECTED';
  } catch {
    return null;
  }
}

async function resolveDatabaseFallbackStatus(): Promise<ConnectionStatus> {
  const activeConnected = await findInstanceByStatusForGlobal('CONNECTED');
  if (activeConnected) return 'CONNECTED';
  const activeInitializing =
    await findInstanceByStatusForGlobal('INITIALIZING');
  return activeInitializing ? 'INITIALIZING' : 'DISCONNECTED';
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const status =
      (await resolveGatewayStatus()) || (await resolveDatabaseFallbackStatus());

    return NextResponse.json({
      success: true,
      status,
      updatedAt: new Date(),
    });
  } catch (error: unknown) {
    logger.error('Erro ao buscar status global do WhatsApp', {
      message: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ status: 'DISCONNECTED' }, { status: 500 });
  }
}

/**
 * Desconecta a instância do WhatsApp (Logout)
 */
export async function DELETE() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    try {
      await evolutionApi.logoutInstance(INSTANCE_NAME);
    } catch {
      logger.info(
        'Erro ao tentar deslogar instância, removendo do banco local...'
      );
    }

    await markInstanceDisconnectedByName(INSTANCE_NAME);

    return NextResponse.json({
      success: true,
      message: 'Desconectado com sucesso',
    });
  } catch (error: unknown) {
    logger.error('Erro ao desconectar WhatsApp', {
      message: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
