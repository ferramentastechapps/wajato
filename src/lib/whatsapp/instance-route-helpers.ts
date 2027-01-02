import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { generateDailyLimitWithJitter } from '@/lib/chip-router';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';

type QrResponseWithNested = {
  base64?: string;
  qrcode?: { base64?: string };
};

export type InstanceUpdateWithAutoWarmup =
  Prisma.WhatsAppInstanceUpdateInput & {
    autoWarmup?: boolean;
    inheritPreviousDayLimits?: boolean;
  };

export function mapConnectionState(
  state: string
): 'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED' {
  if (state === 'CONNECTED') return 'CONNECTED';
  if (state === 'INITIALIZING') return 'INITIALIZING';
  return 'DISCONNECTED';
}

async function applyRecreatedWebhookAndProxy(
  name: string,
  proxy: string | null
): Promise<void> {
  const appUrl =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';
  await evolutionApi.setWebhook(name, `${appUrl}/api/webhook`);
  if (!proxy) return;

  try {
    await evolutionApi.setInstanceProxy(name, proxy);
    logger.info(`[GET Instance] Proxy reconfigurado com sucesso para ${name}`);
  } catch (proxyErr: unknown) {
    logger.error(`Erro ao reconfigurar proxy para ${name}`, {
      message: proxyErr instanceof Error ? proxyErr.message : String(proxyErr),
    });
  }
}

function extractRawQr(res: QrResponseWithNested | null): string | null {
  return res?.base64 || res?.qrcode?.base64 || null;
}

async function recreateInstanceForQr(
  name: string,
  proxy: string | null
): Promise<string | null> {
  try {
    logger.info(
      `[GET Instance] Forçando recriação da instância ${name} no gateway para obter novo QR Code...`
    );
    await evolutionApi.deleteInstance(name).catch(() => undefined);
    const createData = (await evolutionApi.createInstance(
      name,
      true,
      undefined,
      proxy
    )) as QrResponseWithNested | null;
    await applyRecreatedWebhookAndProxy(name, proxy);

    const directQr = extractRawQr(createData);
    if (directQr) return directQr;

    const qrData = (await evolutionApi
      .getQRCode(name)
      .catch(() => null)) as QrResponseWithNested | null;
    return extractRawQr(qrData);
  } catch (err: unknown) {
    logger.error(`Erro ao recriar instância ${name}`, {
      message: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function obtainInstanceQrCode(
  name: string,
  connectionState: string,
  proxy: string | null
): Promise<string | null> {
  if (
    connectionState !== 'DISCONNECTED' &&
    connectionState !== 'INITIALIZING'
  ) {
    return null;
  }
  let raw: string | null = null;
  try {
    const connectData = (await evolutionApi.getQRCode(
      name
    )) as QrResponseWithNested | null;
    raw = connectData?.base64 || connectData?.qrcode?.base64 || null;
    if (!raw) {
      raw = await recreateInstanceForQr(name, proxy);
    }
  } catch {
    raw = await recreateInstanceForQr(name, proxy);
  }
  if (!raw) return null;
  return raw.startsWith('data:') ? raw : `data:image/png;base64,${raw}`;
}

export async function fetchAboutIfConnected(
  name: string,
  status: string,
  phone: string | null
): Promise<string | null> {
  if (status !== 'CONNECTED' || !phone) return null;
  try {
    const contactInfo = await evolutionApi.fetchContactInfo(name, phone);
    return contactInfo?.about || null;
  } catch (err: unknown) {
    logger.warn(`[GET Instance] Erro ao buscar recado do perfil para ${name}`, {
      message: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function syncGatewayProfileUpdates(
  name: string,
  body: Record<string, unknown>
): Promise<NextResponse | null> {
  const actions: Array<{
    key: string;
    label: string;
    run: (val: string) => Promise<unknown>;
  }> = [
    {
      key: 'profileName',
      label: 'nome do perfil',
      run: (v) => evolutionApi.updateProfileName(name, v),
    },
    {
      key: 'profileStatus',
      label: 'recado do perfil',
      run: (v) => evolutionApi.updateProfileStatus(name, v),
    },
    {
      key: 'profilePic',
      label: 'foto de perfil',
      run: (v) => evolutionApi.updateProfilePicture(name, v),
    },
  ];

  for (const act of actions) {
    const val = body[act.key];
    if (val === undefined) continue;
    try {
      await act.run(String(val));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error(`Erro ao atualizar ${act.label} no gateway para ${name}`, {
        message: msg,
      });
      return NextResponse.json(
        { error: `Falha ao atualizar ${act.label}: ${msg}` },
        { status: 400 }
      );
    }
  }

  if (body.proxy !== undefined) {
    const targetProxy = body.proxy ? String(body.proxy) : null;
    try {
      await evolutionApi.setInstanceProxy(name, targetProxy);
      logger.info(
        `[PATCH Instance] Proxy atualizado com sucesso no gateway para ${name}`
      );
    } catch (proxyErr: unknown) {
      logger.error(`Erro ao atualizar proxy no gateway para ${name}`, {
        message:
          proxyErr instanceof Error ? proxyErr.message : String(proxyErr),
      });
    }
  }

  return null;
}

function buildPatchScalarFields(body: Record<string, unknown>) {
  const fields: InstanceUpdateWithAutoWarmup = {};
  if (body.proxy !== undefined) {
    fields.proxy = (body.proxy as string | null) || null;
  }
  if (body.profileName !== undefined) {
    fields.profileName = (body.profileName as string | null) || null;
  }
  if (
    typeof body.profilePic === 'string' &&
    body.profilePic.startsWith('http')
  ) {
    fields.profilePicUrl = body.profilePic;
  }
  if (body.allowCampaigns !== undefined) {
    fields.allowCampaigns = Boolean(body.allowCampaigns);
  }
  if (body.isOfficial !== undefined) {
    fields.isOfficial = Boolean(body.isOfficial);
  }
  return fields;
}

function parsePositiveDailyLimit(raw: unknown, fallback: number): number {
  const parsed = parseInt(String(raw), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(2000, Math.max(1, parsed));
}

export function buildPatchDatabaseFields(
  body: Record<string, unknown>,
  currentInstance?: {
    maxDailyLimit?: number;
    dailyLimitToday?: number;
    campaignDailyLimit?: number;
    warmupDailyLimit?: number;
  }
) {
  const dataToUpdate: InstanceUpdateWithAutoWarmup =
    buildPatchScalarFields(body);
  if (body.maxDailyLimit !== undefined) {
    const parsedLimit = Math.max(
      10,
      parseInt(String(body.maxDailyLimit), 10) || 200
    );
    dataToUpdate.maxDailyLimit = parsedLimit;
    dataToUpdate.dailyLimitToday = generateDailyLimitWithJitter(parsedLimit);
  }
  const hasCampaignLimit = body.campaignDailyLimit !== undefined;
  const hasWarmupLimit = body.warmupDailyLimit !== undefined;
  if (hasCampaignLimit) {
    dataToUpdate.campaignDailyLimit = parsePositiveDailyLimit(
      body.campaignDailyLimit,
      currentInstance?.campaignDailyLimit ?? 200
    );
  }
  if (hasWarmupLimit) {
    dataToUpdate.warmupDailyLimit = parsePositiveDailyLimit(
      body.warmupDailyLimit,
      currentInstance?.warmupDailyLimit ?? 100
    );
  }
  if (body.inheritPreviousDayLimits !== undefined) {
    dataToUpdate.inheritPreviousDayLimits = Boolean(
      body.inheritPreviousDayLimits
    );
  }
  if (
    (hasCampaignLimit || hasWarmupLimit) &&
    body.maxDailyLimit === undefined
  ) {
    const nextCampaign =
      typeof dataToUpdate.campaignDailyLimit === 'number'
        ? dataToUpdate.campaignDailyLimit
        : (currentInstance?.campaignDailyLimit ?? 200);
    const nextWarmup =
      typeof dataToUpdate.warmupDailyLimit === 'number'
        ? dataToUpdate.warmupDailyLimit
        : (currentInstance?.warmupDailyLimit ?? 100);
    const minCombined = nextCampaign + nextWarmup;
    const currentMax = currentInstance?.maxDailyLimit ?? 200;
    const currentToday = currentInstance?.dailyLimitToday ?? 200;
    if (currentMax < minCombined + 10) {
      dataToUpdate.maxDailyLimit = minCombined + 10;
    }
    if (currentToday < minCombined) {
      dataToUpdate.dailyLimitToday = minCombined;
    }
  }
  if (body.warmupStage !== undefined) {
    dataToUpdate.warmupStage = String(body.warmupStage);
  }
  if (body.companyId !== undefined) {
    const nextCompanyId = (body.companyId as string | null) || null;
    dataToUpdate.company = nextCompanyId
      ? { connect: { id: nextCompanyId } }
      : { disconnect: true };
  }
  if (body.autoWarmup !== undefined) {
    dataToUpdate.autoWarmup = Boolean(body.autoWarmup);
  }
  return dataToUpdate;
}
