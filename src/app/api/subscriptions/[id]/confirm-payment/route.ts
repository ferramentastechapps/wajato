import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { findSubscriptionById } from '@/lib/repositories/subscription-repository';

const PLAN_BY_MONTHS: Record<number, string> = {
  1: '1 mês',
  3: '3 meses',
  6: '6 meses',
  12: '12 meses',
};

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) d.setDate(0);
  return d;
}

function parsePaymentConfirmationBody(
  body: {
    months?: unknown;
    connections?: unknown;
  } | null
) {
  const months = Number(body?.months);
  const basePlanName = PLAN_BY_MONTHS[months];
  if (!basePlanName) {
    return { error: 'Duração inválida (use 1, 3, 6 ou 12 meses)' };
  }

  let connections: number | null = null;
  if (body?.connections !== undefined && body?.connections !== null) {
    connections = Number(body.connections);
    if (![1, 2, 3].includes(connections)) {
      return { error: 'Telas inválidas (use 1, 2 ou 3)' };
    }
  }

  const planName =
    connections && connections > 1
      ? `${basePlanName} — ${connections} telas`
      : basePlanName;
  return { months, connections, planName };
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

    const body = (await request.json().catch(() => null)) as {
      months?: unknown;
      connections?: unknown;
    } | null;
    const parsed = parsePaymentConfirmationBody(body);
    if ('error' in parsed) {
      return NextResponse.json({ message: parsed.error }, { status: 400 });
    }

    const now = new Date();
    const base = sub.expiresAt.getTime() > now.getTime() ? sub.expiresAt : now;
    const expiresAt = addMonths(base, parsed.months);

    const { recordPaidRenewal } = await import('@/lib/subscriptions');
    const result = await recordPaidRenewal({
      username: sub.username,
      expiresAt,
      planName: parsed.planName,
      connections: parsed.connections,
      source: 'manual',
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
