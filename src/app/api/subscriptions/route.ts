import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  listCampaignLeadsWithoutActiveSub,
  listSubscriptionsWithOrigin,
} from '@/lib/repositories/subscription-campaign-queries';
import {
  createSubscriptionRecord,
  expireOverdueSubscriptions,
  getPhoneCandidates,
  listSubscriptionInstanceOptions,
  normalizeBrPhone,
} from '@/lib/repositories/subscription-repository';
import { getEffectiveSubscriptionStatus } from '@/lib/subscriptions-expiry';

const VALID_PANELS = ['painel_plus', 'smartplay'];
const VALID_STATUSES = ['trial', 'active', 'expired'];

function optionalTrimmedStr(val: unknown): string | null {
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function parseConnections(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 1) return null;
  return Math.floor(num);
}

function validateSubscriptionFields(fields: {
  phone: string;
  panel: string;
  username: string;
  status: string;
  expiresAt: Date | null;
}): string | null {
  if (!fields.phone) return 'Telefone é obrigatório';
  if (!VALID_PANELS.includes(fields.panel)) {
    return 'Painel inválido (painel_plus ou smartplay)';
  }
  if (!fields.username) return 'Usuário é obrigatório';
  if (!fields.expiresAt || isNaN(fields.expiresAt.getTime())) {
    return 'Vencimento inválido';
  }
  if (!VALID_STATUSES.includes(fields.status)) {
    return 'Status inválido (trial, active ou expired)';
  }
  return null;
}

function parseSubscriptionBody(body: Record<string, unknown>) {
  const phone = normalizeBrPhone(
    typeof body.phone === 'string' ? body.phone : ''
  );
  const name = optionalTrimmedStr(body.name);
  const panel = typeof body.panel === 'string' ? body.panel : '';
  const username = optionalTrimmedStr(body.username) ?? '';
  const status = typeof body.status === 'string' ? body.status : 'trial';
  const expiresAt = body.expiresAt ? new Date(String(body.expiresAt)) : null;

  const error = validateSubscriptionFields({
    phone,
    panel,
    username,
    status,
    expiresAt,
  });
  if (error || !expiresAt) return { error: error ?? 'Vencimento inválido' };

  return {
    data: {
      phone,
      name,
      panel,
      username,
      planName: optionalTrimmedStr(body.planName),
      connections: parseConnections(body.connections),
      expiresAt,
      payUrl: optionalTrimmedStr(body.payUrl),
      status: getEffectiveSubscriptionStatus(status, expiresAt),
      ...(body.preferredInstanceName !== undefined
        ? {
            preferredInstanceName: optionalTrimmedStr(
              body.preferredInstanceName
            ),
          }
        : {}),
    },
  };
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    await expireOverdueSubscriptions();

    const [subscriptions, instances] = await Promise.all([
      listSubscriptionsWithOrigin(),
      listSubscriptionInstanceOptions(
        user.role !== 'ADMIN' ? user.companyId : undefined
      ),
    ]);
    const nowMs = Date.now();
    const activePhoneCandidates = new Set<string>();
    for (const sub of subscriptions) {
      if (sub.status === 'active' && sub.expiresAt.getTime() > nowMs) {
        for (const cand of getPhoneCandidates(sub.phone)) {
          activePhoneCandidates.add(cand);
        }
      }
    }
    const campaignLeads = await listCampaignLeadsWithoutActiveSub(
      activePhoneCandidates
    );

    return NextResponse.json({
      success: true,
      subscriptions,
      campaignLeads,
      instances,
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao listar assinaturas:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const parsed = parseSubscriptionBody(body);
    if ('error' in parsed) {
      return NextResponse.json({ message: parsed.error }, { status: 400 });
    }

    const subscription = await createSubscriptionRecord({
      ...parsed.data,
      companyId: user.companyId ?? null,
    });
    return NextResponse.json({ success: true, subscription }, { status: 201 });
  } catch (error: unknown) {
    logger.error(
      'Erro ao criar assinatura:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
