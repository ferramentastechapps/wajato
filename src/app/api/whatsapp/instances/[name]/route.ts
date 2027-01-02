import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { clearChipDailyLimitPausedAt } from '@/lib/chip-protection-telemetry';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  findProxyConflict,
  normalizeProxyUrl,
  syncProxyInUseFlags,
  withProxyAllocationLock,
} from '@/lib/proxy-allocation';
import {
  clearOtherOfficialInstances,
  deleteInstanceRecordByName,
  findInstanceByName,
  updateInstanceFieldsByName,
  updateInstanceSyncStateByName,
} from '@/lib/repositories/whatsapp-repository';
import {
  buildPatchDatabaseFields,
  fetchAboutIfConnected,
  mapConnectionState,
  obtainInstanceQrCode,
  syncGatewayProfileUpdates,
} from '@/lib/whatsapp/instance-route-helpers';
import { invalidateInstanceAvatarCache } from '@/lib/whatsapp/instances-sync';

type Params = { params: Promise<{ name: string }> };

async function resolveProfilePicIfMissing(
  name: string,
  status: string,
  phone: string | null,
  currentPic: string | null
): Promise<string | null> {
  if (currentPic || status !== 'CONNECTED' || !phone) return currentPic;
  const fetched = await evolutionApi
    .fetchUserAvatar(name, phone)
    .catch(() => null);
  if (!fetched) return null;
  await updateInstanceFieldsByName(name, { profilePicUrl: fetched });
  return fetched;
}

// GET — Obtém ou atualiza o status de conexão de uma instância específica
export async function GET(_req: Request, { params }: Params) {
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

    const connectionState = await evolutionApi.getConnectionState(name);
    const qrCodeBase64 = await obtainInstanceQrCode(
      name,
      connectionState,
      dbInst.proxy
    );
    const status = mapConnectionState(connectionState);

    const updatedInst = await updateInstanceSyncStateByName(
      name,
      status,
      status === 'CONNECTED' ? null : qrCodeBase64
    );
    const about = await fetchAboutIfConnected(
      name,
      updatedInst.status,
      updatedInst.phone
    );
    const profilePicUrl = await resolveProfilePicIfMissing(
      name,
      updatedInst.status,
      updatedInst.phone,
      updatedInst.profilePicUrl
    );

    return NextResponse.json({
      success: true,
      status: updatedInst.status,
      qrCode: updatedInst.qrCode,
      phone: updatedInst.phone,
      profileName: updatedInst.profileName,
      profilePicUrl,
      about,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    logger.error('Erro ao consultar status da instância', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE — Remove completamente a instância da API Evolution e do banco local
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { name } = await params;
    const dbInst = await findInstanceByName(name);
    if (!dbInst) {
      return NextResponse.json(
        { error: 'Instância não encontrada no banco' },
        { status: 404 }
      );
    }

    try {
      await evolutionApi.deleteInstance(name);
    } catch (err: unknown) {
      logger.warn(`Erro ao excluir instância ${name} do gateway`, {
        message: err instanceof Error ? err.message : String(err),
      });
    }

    await deleteInstanceRecordByName(name);
    if (dbInst.proxy) {
      await syncProxyInUseFlags();
    }
    return NextResponse.json({
      success: true,
      message: 'Instância excluída com sucesso',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    logger.error('Erro ao excluir instância', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function clearDailyLimitPauseIfRecovered(
  name: string,
  updatedInst: {
    dailyMsgCount: number;
    dailyLimitToday?: number;
    maxDailyLimit?: number;
    campaignDailyMsgCount?: number;
    campaignDailyLimit?: number;
  }
) {
  const totalCap =
    updatedInst.dailyLimitToday || updatedInst.maxDailyLimit || 200;
  const campaignCap = updatedInst.campaignDailyLimit ?? totalCap;
  if (
    (updatedInst.campaignDailyMsgCount ?? 0) < campaignCap &&
    updatedInst.dailyMsgCount < totalCap
  ) {
    await clearChipDailyLimitPausedAt(name);
  }
}

async function validateAndNormalizePatchProxy(
  name: string,
  rawProxy: unknown
): Promise<{ proxy: string | null } | { error: NextResponse }> {
  const normalizedProxy =
    typeof rawProxy === 'string' && rawProxy.trim()
      ? normalizeProxyUrl(rawProxy)
      : null;

  if (!normalizedProxy) {
    return { proxy: null };
  }

  if (!normalizedProxy.match(/^(https?|socks5):\/\/.+/i)) {
    return {
      error: NextResponse.json(
        {
          error:
            'Formato de proxy inválido. Use http://, https:// ou socks5://',
        },
        { status: 400 }
      ),
    };
  }

  const conflict = await findProxyConflict(normalizedProxy, name);
  if (conflict) {
    return {
      error: NextResponse.json(
        {
          error: `Este proxy já está em uso pela instância "${conflict.instanceName}". Cada instância deve usar um proxy exclusivo.`,
        },
        { status: 409 }
      ),
    };
  }

  return { proxy: normalizedProxy };
}

async function applyInstancePatch(
  name: string,
  body: Record<string, unknown>
): Promise<NextResponse> {
  const dbInst = await findInstanceByName(name);
  if (!dbInst) {
    return NextResponse.json(
      { error: 'Instância não encontrada' },
      { status: 404 }
    );
  }

  if (body.proxy !== undefined) {
    const validated = await validateAndNormalizePatchProxy(name, body.proxy);
    if ('error' in validated) return validated.error;
    body.proxy = validated.proxy;
  }

  const gatewayError = await syncGatewayProfileUpdates(name, body);
  if (gatewayError) return gatewayError;

  const effectiveCompanyId =
    body.companyId !== undefined
      ? (body.companyId as string | null) || null
      : dbInst.companyId;
  if (Boolean(body.isOfficial) && effectiveCompanyId) {
    await clearOtherOfficialInstances(effectiveCompanyId, name);
  }
  if (body.profilePic !== undefined) invalidateInstanceAvatarCache(name);

  const updatedInst = await updateInstanceFieldsByName(
    name,
    buildPatchDatabaseFields(body, dbInst)
  );
  if (body.proxy !== undefined) {
    await syncProxyInUseFlags();
  }
  await clearDailyLimitPauseIfRecovered(name, updatedInst);
  return NextResponse.json({ success: true, instance: updatedInst });
}

// PATCH — Atualiza configurações da instância (proxy, perfil, etc.)
export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { name } = await params;
    const body = (await req.json()) as Record<string, unknown>;

    return await withProxyAllocationLock(() => applyInstancePatch(name, body));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    logger.error('Erro ao atualizar instância', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
