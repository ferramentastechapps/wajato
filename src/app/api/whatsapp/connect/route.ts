import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  ensureAutoWarmupForConnectedInstance,
  findOldestInstanceForConnect,
  listInstancesBasicForConnect,
  updateInstanceQrAndStatusById,
  updateInstanceStatusMany,
} from '@/lib/repositories/whatsapp-repository';

type QrDataWithNested = {
  base64?: string;
  qrcode?: { base64?: string };
};

type InstanceWithOptionalFlags = NonNullable<
  Awaited<ReturnType<typeof findOldestInstanceForConnect>>
> & {
  autoWarmup?: boolean | null;
};

function mapConnectionStateToDbStatus(
  state: string
): 'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED' {
  if (state === 'CONNECTED') return 'CONNECTED';
  if (state === 'INITIALIZING') return 'INITIALIZING';
  return 'DISCONNECTED';
}

async function fetchFormattedQrIfNeeded(
  targetName: string,
  connectionState: string
): Promise<string | null> {
  if (
    connectionState !== 'DISCONNECTED' &&
    connectionState !== 'INITIALIZING'
  ) {
    return null;
  }
  try {
    const connectData = (await evolutionApi.getQRCode(
      targetName
    )) as QrDataWithNested | null;
    const raw = connectData?.base64 || connectData?.qrcode?.base64 || null;
    if (!raw) return null;
    return raw.startsWith('data:') ? raw : `data:image/png;base64,${raw}`;
  } catch {
    return null;
  }
}

async function connectAndSyncInstance(
  existingInstance: InstanceWithOptionalFlags
) {
  const targetName = existingInstance.name;
  const connectionState = await evolutionApi.getConnectionState(targetName);
  const qrCodeBase64 = await fetchFormattedQrIfNeeded(
    targetName,
    connectionState
  );
  const dbStatus = mapConnectionStateToDbStatus(connectionState);
  const wasDisconnected = existingInstance.status === 'DISCONNECTED';

  await updateInstanceQrAndStatusById(
    existingInstance.id,
    dbStatus,
    qrCodeBase64
  );

  if (
    dbStatus === 'CONNECTED' &&
    wasDisconnected &&
    existingInstance.autoWarmup
  ) {
    try {
      await ensureAutoWarmupForConnectedInstance(targetName);
    } catch (err: unknown) {
      logger.error('[Auto-warmup] Erro ao criar campanha', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return NextResponse.json({
    success: true,
    status: dbStatus,
    qrCode: qrCodeBase64,
  });
}

// GET — Lista e sincroniza todas as instâncias cadastradas (para o dropdown no CreateWarmupModal)
export async function GET() {
  try {
    const instances = await listInstancesBasicForConnect();
    const synced = await Promise.all(
      instances.map(async (inst) => {
        try {
          const liveState = await evolutionApi.getConnectionState(inst.name);
          if (liveState !== inst.status) {
            await updateInstanceStatusMany(inst.name, liveState);
            return { ...inst, status: liveState };
          }
        } catch {
          // ignore unreachable socket during list sync
        }
        return inst;
      })
    );
    return NextResponse.json(synced);
  } catch {
    return NextResponse.json({ instances: [] }, { status: 200 });
  }
}

export async function POST() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const existingInstance =
      (await findOldestInstanceForConnect()) as InstanceWithOptionalFlags | null;
    if (!existingInstance) {
      return NextResponse.json(
        {
          message:
            'Nenhuma instância cadastrada. Crie uma conexão na tela de Conexões primeiro.',
        },
        { status: 400 }
      );
    }

    return await connectAndSyncInstance(existingInstance);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Erro interno no servidor';
    logger.error('Erro ao conectar WhatsApp', { message });
    return NextResponse.json({ message }, { status: 500 });
  }
}
