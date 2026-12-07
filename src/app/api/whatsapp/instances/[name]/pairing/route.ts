import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  findInstanceByName,
  updateInstancePairingPhone,
} from '@/lib/repositories/whatsapp-repository';

type Params = { params: Promise<{ name: string }> };

type PairingCreateShape = {
  pairingCode?: string;
  qrcode?: { pairingCode?: string; code?: string };
} | null;

function extractPairingCodeFromCreate(
  createRes: PairingCreateShape
): string | null {
  const candidates = [
    createRes?.pairingCode,
    createRes?.qrcode?.pairingCode,
    createRes?.qrcode?.code,
  ];
  const match = candidates.find(
    (c): c is string =>
      typeof c === 'string' &&
      c.trim().length >= 6 &&
      c.trim().length <= 12 &&
      !c.includes('+') &&
      !c.includes('/') &&
      !c.includes('@')
  );
  return match ? match.trim() : null;
}

async function createPairingInstanceWithRetry(
  name: string,
  formattedPhone: string
): Promise<PairingCreateShape> {
  try {
    return (await evolutionApi.createInstance(
      name,
      false,
      formattedPhone
    )) as PairingCreateShape;
  } catch {
    logger.info(
      `[Pairing] Recriação direta falhou, tentando delete forçado e recriação nova para '${name}'...`
    );
    try {
      await evolutionApi.deleteInstance(name);
      await new Promise((res) => setTimeout(res, 1000));
      return (await evolutionApi.createInstance(
        name,
        false,
        formattedPhone
      )) as PairingCreateShape;
    } catch (innerErr: unknown) {
      logger.error(
        `[Pairing] Erro na segunda tentativa de criação para '${name}'`,
        {
          message:
            innerErr instanceof Error ? innerErr.message : String(innerErr),
        }
      );
      return null;
    }
  }
}

async function restorePairingWebhookAndProxy(
  name: string,
  proxy: string | null
): Promise<void> {
  const appUrl =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';
  try {
    await evolutionApi.setWebhook(name, `${appUrl}/api/webhook`);
  } catch {
    // non-critical
  }
  if (!proxy) return;
  try {
    await evolutionApi.setInstanceProxy(name, proxy);
  } catch {
    // non-critical
  }
}

async function recreateInstanceForPairing(
  name: string,
  formattedPhone: string,
  proxy: string | null
): Promise<string | null> {
  await evolutionApi.logoutInstance(name).catch(() => {});
  await evolutionApi.deleteInstance(name).catch(() => {});
  await new Promise((res) => setTimeout(res, 1500));

  const createRes = await createPairingInstanceWithRetry(name, formattedPhone);
  let pairingCodeStr = extractPairingCodeFromCreate(createRes);
  if (!pairingCodeStr) {
    await new Promise((res) => setTimeout(res, 1000));
    const secondRes = await evolutionApi.getPairingCode(name, formattedPhone);
    pairingCodeStr = secondRes.code;
  }

  await restorePairingWebhookAndProxy(name, proxy);
  return pairingCodeStr;
}

async function resolvePairingCode(
  name: string,
  formattedPhone: string,
  proxy: string | null
): Promise<string | null> {
  try {
    const directRes = await evolutionApi.getPairingCode(name, formattedPhone);
    if (directRes.code) return directRes.code;
  } catch (directErr: unknown) {
    const msg =
      directErr instanceof Error ? directErr.message : String(directErr);
    logger.info(
      `[Pairing] Tentativa direta falhou para '${name}': ${msg}. Forçando recriação da instância em modo pairing code...`
    );
  }
  return recreateInstanceForPairing(name, formattedPhone, proxy);
}

async function issuePairingCodeForInstance(
  name: string,
  formattedPhone: string
): Promise<NextResponse> {
  const dbInst = await findInstanceByName(name);
  if (!dbInst) {
    return NextResponse.json(
      { error: 'Instância não encontrada no banco' },
      { status: 404 }
    );
  }

  const pairingCodeStr = await resolvePairingCode(
    name,
    formattedPhone,
    dbInst.proxy
  );
  if (!pairingCodeStr) {
    return NextResponse.json(
      {
        error:
          'O gateway Evolution não retornou um código de pareamento válido.',
      },
      { status: 500 }
    );
  }

  await updateInstancePairingPhone(name, formattedPhone);
  return NextResponse.json({ success: true, code: pairingCodeStr });
}

export async function POST(req: Request, { params }: Params) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { name } = await params;
    const { phone } = await req.json();
    if (!phone) {
      return NextResponse.json(
        { error: 'O número de telefone é obrigatório para pareamento' },
        { status: 400 }
      );
    }

    const formattedPhone = evolutionApi.formatPhone(phone);
    if (!formattedPhone || formattedPhone.length < 10) {
      return NextResponse.json(
        { error: 'Número de telefone inválido' },
        { status: 400 }
      );
    }

    return await issuePairingCodeForInstance(name, formattedPhone);
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : 'Erro interno ao obter código de pareamento';
    logger.error('Erro ao gerar código de pareamento', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
