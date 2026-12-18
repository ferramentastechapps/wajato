import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  findSubscriptionById,
  updateSubscriptionRecord,
  upsertContactForSubscription,
} from '@/lib/repositories/subscription-repository';

const PLAN_BY_MONTHS: Record<number, string> = {
  1: '1 mês',
  3: '3 meses',
  6: '6 meses',
  12: '12 meses',
};

const VALID_PANELS = ['painel_plus', 'smartplay'];

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) d.setDate(0);
  return d;
}

interface ConfirmPaymentPayload {
  months?: unknown;
  connections?: unknown;
  name?: unknown;
  username?: unknown;
  panel?: unknown;
  sendConfirmation?: unknown;
  preferredInstanceName?: unknown;
}

function optionalStr(val: unknown): string | undefined {
  return typeof val === 'string' && val.trim() ? val.trim() : undefined;
}

function parseConnectionsCount(
  raw: unknown
): { value: number | null } | { error: string } {
  if (raw === undefined || raw === null) return { value: null };
  const conns = Number(raw);
  if (!Number.isInteger(conns) || conns < 1 || conns > 10) {
    return { error: 'Telas inválidas (use entre 1 e 10)' };
  }
  return { value: conns };
}

function parsePaymentConfirmationBody(body: ConfirmPaymentPayload | null) {
  const months = Number(body?.months);
  const basePlanName = PLAN_BY_MONTHS[months];
  if (!basePlanName) {
    return { error: 'Duração inválida (use 1, 3, 6 ou 12 meses)' };
  }

  const connsResult = parseConnectionsCount(body?.connections);
  if ('error' in connsResult) return connsResult;

  const connections = connsResult.value;
  const panel =
    typeof body?.panel === 'string' && VALID_PANELS.includes(body.panel)
      ? body.panel
      : undefined;
  const planName =
    connections && connections > 1
      ? `${basePlanName} — ${connections} telas`
      : `${basePlanName} — 1 tela`;

  return {
    months,
    connections,
    planName,
    panel,
    username: optionalStr(body?.username),
    name: optionalStr(body?.name),
    sendConfirmation: body?.sendConfirmation !== false,
    preferredInstanceName:
      body?.preferredInstanceName !== undefined
        ? (optionalStr(body.preferredInstanceName) ?? null)
        : undefined,
  };
}

async function syncPaymentContact(params: {
  subId: string;
  phone: string;
  contactId: string | null;
  name?: string;
  preferredInstanceName?: string | null;
  companyId: string | null;
}) {
  const hasPreferredUpdate = params.preferredInstanceName !== undefined;
  if (!params.name && !hasPreferredUpdate && params.contactId) return;
  const contactId = await upsertContactForSubscription({
    phone: params.phone,
    name: params.name,
    companyId: params.companyId,
    explicitName: Boolean(params.name),
    preferredInstanceName: params.preferredInstanceName,
    explicitPreferredInstance: hasPreferredUpdate,
  });
  if (!params.contactId) {
    await updateSubscriptionRecord(params.subId, {
      contact: { connect: { id: contactId } },
    });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const sub = await findSubscriptionById(id);
    if (!sub) {
      return NextResponse.json(
        {
          success: false,
          result: 'not_found',
          message: 'Assinatura não encontrada',
        },
        { status: 404 }
      );
    }

    const body = (await request
      .json()
      .catch(() => null)) as ConfirmPaymentPayload | null;
    const parsed = parsePaymentConfirmationBody(body);
    if ('error' in parsed) {
      return NextResponse.json({ message: parsed.error }, { status: 400 });
    }

    await syncPaymentContact({
      subId: sub.id,
      phone: sub.phone,
      contactId: sub.contactId,
      name: parsed.name,
      preferredInstanceName: parsed.preferredInstanceName,
      companyId: user.companyId ?? null,
    });

    const now = new Date();
    const base =
      sub.status !== 'trial' && sub.expiresAt.getTime() > now.getTime()
        ? sub.expiresAt
        : now;
    const expiresAt = addMonths(base, parsed.months);

    const { recordPaidRenewal } = await import('@/lib/subscriptions');
    const result = await recordPaidRenewal({
      subscriptionId: sub.id,
      username: parsed.username ?? sub.username,
      panel: parsed.panel,
      expiresAt,
      planName: parsed.planName,
      connections: parsed.connections,
      source: 'manual',
      sendConfirmation: parsed.sendConfirmation,
      preferredInstanceName: parsed.preferredInstanceName,
    });

    return NextResponse.json({
      success: true,
      result,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao confirmar pagamento da assinatura:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
