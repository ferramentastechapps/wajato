import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  createAutoWarmupCampaign,
  findActiveWarmupForInstance,
  findConnectedPartnerPhones,
  findInstanceForAutoWarmup,
} from '@/lib/repositories/warmup-pool-repository';

type InstanceWithOptionalFlags = NonNullable<
  Awaited<ReturnType<typeof findInstanceForAutoWarmup>>
> & {
  autoWarmup?: boolean | null;
};

async function validateInstanceEligibility(
  instanceName: string
): Promise<NextResponse | null> {
  const instance = (await findInstanceForAutoWarmup(
    instanceName
  )) as InstanceWithOptionalFlags | null;
  if (!instance) {
    return NextResponse.json(
      { error: 'Instância não encontrada' },
      { status: 404 }
    );
  }
  if (instance.status !== 'CONNECTED') {
    return NextResponse.json(
      { error: 'Chip precisa estar conectado' },
      { status: 400 }
    );
  }
  if (!instance.autoWarmup) {
    return NextResponse.json(
      { error: 'Auto-aquecimento não está ativo' },
      { status: 400 }
    );
  }
  return null;
}

async function createOrReturnAutoWarmup(instanceName: string) {
  const hasWarmup = await findActiveWarmupForInstance(instanceName);
  if (hasWarmup) {
    return NextResponse.json({
      message: 'Campanha já existe',
      campaign: hasWarmup,
    });
  }

  const otherChips = await findConnectedPartnerPhones(instanceName);
  const phones = otherChips
    .map((c) => c.phone)
    .filter((p): p is string => Boolean(p));

  if (phones.length === 0) {
    return NextResponse.json(
      { error: 'Nenhum outro chip conectado para aquecimento mútuo' },
      { status: 400 }
    );
  }

  const campaign = await createAutoWarmupCampaign(instanceName, phones);
  return NextResponse.json({ success: true, campaign });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { instanceName } = await req.json();
    if (!instanceName) {
      return NextResponse.json(
        { error: 'instanceName obrigatório' },
        { status: 400 }
      );
    }

    const eligibilityError = await validateInstanceEligibility(instanceName);
    if (eligibilityError) return eligibilityError;

    return await createOrReturnAutoWarmup(instanceName);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    logger.error('[Auto-warmup] Erro ao criar campanha', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
