import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  findProxyConflict,
  normalizeProxyUrl,
  syncProxyInUseFlags,
  withProxyAllocationLock,
} from '@/lib/proxy-allocation';
import { findHealthyUniqueFreeProxy } from '@/lib/proxy-healer';
import {
  createWhatsAppInstanceRecord,
  findInstanceByName,
  listInstancesForSession,
} from '@/lib/repositories/whatsapp-repository';
import {
  findLatestDisconnectionByInstances,
  type LatestChipDisconnection,
} from '@/lib/repositories/disconnection-analysis-repository';
import {
  autoRegisterMissingApiInstances,
  syncAndEnrichInstance,
} from '@/lib/whatsapp/instances-sync';

function inferCreatedConnectionState(
  status: string | undefined,
  qrCodeBase64: string | null
): 'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED' {
  if (status === 'open') return 'CONNECTED';
  return qrCodeBase64 ? 'DISCONNECTED' : 'INITIALIZING';
}

async function fetchInitialQrSafe(cleanName: string): Promise<string | null> {
  try {
    const qrData = await evolutionApi.getQRCode(cleanName);
    return qrData?.base64 || null;
  } catch {
    return null;
  }
}

async function provisionGatewayInstance(
  cleanName: string,
  proxy?: string | null
): Promise<
  | {
      qrCodeBase64: string | null;
      connectionState: 'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED';
    }
  | { error: string }
> {
  try {
    const createData = await evolutionApi.createInstance(
      cleanName,
      true,
      undefined,
      proxy
    );
    const status = createData?.instance?.status;
    let qrCodeBase64 = createData?.qrcode?.base64 || null;
    if (!qrCodeBase64 && status !== 'open') {
      qrCodeBase64 = await fetchInitialQrSafe(cleanName);
    }
    return {
      qrCodeBase64,
      connectionState: inferCreatedConnectionState(status, qrCodeBase64),
    };
  } catch (err: unknown) {
    const qrCodeBase64 = await fetchInitialQrSafe(cleanName);
    if (qrCodeBase64) {
      return { qrCodeBase64, connectionState: 'DISCONNECTED' };
    }
    const msg =
      err instanceof Error
        ? err.message
        : 'Erro ao criar instância na API Evolution';
    return { error: msg };
  }
}

async function configureInstanceProxyAndWebhook(
  cleanName: string,
  proxy?: string | null
) {
  if (proxy) {
    try {
      await evolutionApi.setInstanceProxy(cleanName, proxy);
      logger.info(
        `[POST Instance] Proxy configurado com sucesso para ${cleanName}`
      );
    } catch (proxyErr: unknown) {
      logger.error(
        `[POST Instance] Erro ao configurar proxy para ${cleanName}`,
        {
          message:
            proxyErr instanceof Error ? proxyErr.message : String(proxyErr),
        }
      );
    }
  }

  const appUrl =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';
  try {
    await evolutionApi.setWebhook(cleanName, `${appUrl}/api/webhook`);
  } catch (webhookErr: unknown) {
    logger.error(`Erro ao configurar webhook para ${cleanName}`, {
      message:
        webhookErr instanceof Error ? webhookErr.message : String(webhookErr),
    });
  }
}

async function resolveRequestedProxy(
  proxy: unknown,
  autoAssignProxy: boolean
): Promise<{ proxy: string | null } | { error: NextResponse }> {
  if (autoAssignProxy || proxy === 'AUTO') {
    const freeProxy = await findHealthyUniqueFreeProxy();
    if (!freeProxy) {
      return {
        error: NextResponse.json(
          {
            error:
              'Nenhum proxy livre e online disponível. Cadastre ou verifique seus proxies em Configurações > Proxies.',
          },
          { status: 409 }
        ),
      };
    }
    return { proxy: freeProxy.url };
  }

  if (typeof proxy !== 'string' || !proxy.trim()) {
    return { proxy: null };
  }

  const normalized = normalizeProxyUrl(proxy);
  if (!normalized.match(/^(https?|socks5):\/\/.+/i)) {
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

  const conflict = await findProxyConflict(normalized);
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

  return { proxy: normalized };
}

async function createAndRegisterInstance(
  cleanName: string,
  proxy: unknown,
  autoAssignProxy: boolean,
  companyId: string | null
) {
  return withProxyAllocationLock(async () => {
    const existing = await findInstanceByName(cleanName);
    if (existing) {
      return NextResponse.json(
        { error: 'Já existe uma instância cadastrada com este nome' },
        { status: 400 }
      );
    }

    const proxyResolution = await resolveRequestedProxy(proxy, autoAssignProxy);
    if ('error' in proxyResolution) {
      return proxyResolution.error;
    }
    const resolvedProxy = proxyResolution.proxy;

    const gateway = await provisionGatewayInstance(cleanName, resolvedProxy);
    if ('error' in gateway) {
      return NextResponse.json({ error: gateway.error }, { status: 500 });
    }

    const newInst = await createWhatsAppInstanceRecord({
      name: cleanName,
      status: gateway.connectionState,
      qrCode: gateway.qrCodeBase64,
      proxy: resolvedProxy,
      companyId,
    });

    if (resolvedProxy) {
      await syncProxyInUseFlags();
    }

    await configureInstanceProxyAndWebhook(cleanName, resolvedProxy);
    return NextResponse.json(
      { success: true, instance: newInst },
      { status: 201 }
    );
  });
}

// GET — Lista e sincroniza todas as instâncias do banco local com a Evolution API
export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const apiInstances = await evolutionApi.fetchInstances();
    await autoRegisterMissingApiInstances(apiInstances, user.companyId);

    const dbInstances = await listInstancesForSession(
      user.role !== 'ADMIN' ? user.companyId : undefined
    );
    const [enrichedInstances, disconnectionsByChip] = await Promise.all([
      Promise.all(
        dbInstances.map((dbInst) => syncAndEnrichInstance(dbInst, apiInstances))
      ),
      findLatestDisconnectionByInstances(
        dbInstances.map((dbInst) => dbInst.name)
      ).catch(() => ({})),
    ]);

    const disconnectionsMap: Record<string, LatestChipDisconnection> =
      disconnectionsByChip;
    const withDisconnectionHistory = enrichedInstances.map((inst) => ({
      ...inst,
      latestDisconnection: disconnectionsMap[inst.name] ?? null,
    }));

    return NextResponse.json(withDisconnectionHistory);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    logger.error('Erro ao listar conexões', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST — Cadastra uma nova instância (cria no gateway e insere no banco local)
export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { name, proxy, autoAssignProxy } = await req.json();
    if (!name || typeof name !== 'string') {
      return NextResponse.json(
        { error: 'O nome da instância é obrigatório' },
        { status: 400 }
      );
    }

    const cleanName = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');
    if (!cleanName) {
      return NextResponse.json(
        { error: 'Nome de instância inválido' },
        { status: 400 }
      );
    }

    return await createAndRegisterInstance(
      cleanName,
      proxy,
      Boolean(autoAssignProxy),
      user.companyId || null
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    logger.error('Erro ao cadastrar instância', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
