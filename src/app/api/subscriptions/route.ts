import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  createSubscriptionRecord,
  listSubscriptions,
} from '@/lib/repositories/subscription-repository';

const VALID_PANELS = ['painel_plus', 'smartplay'];
const VALID_STATUSES = ['trial', 'active', 'expired'];

function normalizePhone(phone: unknown): string {
  return typeof phone === 'string' ? phone.replace(/\D/g, '') : '';
}

function optionalTrimmedStr(val: unknown): string | null {
  return typeof val === 'string' && val.trim() ? val.trim() : null;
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
  const phone = normalizePhone(body.phone);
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
      panel,
      username,
      planName: optionalTrimmedStr(body.planName),
      connections:
        typeof body.connections === 'number' ? body.connections : null,
      expiresAt,
      payUrl: optionalTrimmedStr(body.payUrl),
      status,
    },
  };
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const subscriptions = await listSubscriptions();
    return NextResponse.json({ success: true, subscriptions });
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

    const subscription = await createSubscriptionRecord(parsed.data);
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
