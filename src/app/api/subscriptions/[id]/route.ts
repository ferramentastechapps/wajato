import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  deleteSubscriptionById,
  findContactIdByPhone,
  findSubscriptionById,
  updateSubscriptionRecord,
} from '@/lib/repositories/subscription-repository';

const VALID_PANELS = ['painel_plus', 'smartplay'];
const VALID_STATUSES = ['trial', 'active', 'expired'];

function normalizePhone(phone: unknown): string {
  return typeof phone === 'string' ? phone.replace(/\D/g, '') : '';
}

function buildOptionalString(val: unknown): string | null {
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function applyCoreSubscriptionFields(
  body: Record<string, unknown>,
  data: Prisma.SubscriptionUpdateInput
): string | null {
  if (body.phone !== undefined) {
    const phone = normalizePhone(body.phone);
    if (!phone) return 'Telefone inválido';
    data.phone = phone;
  }
  if (body.panel !== undefined) {
    if (typeof body.panel !== 'string' || !VALID_PANELS.includes(body.panel)) {
      return 'Painel inválido (painel_plus ou smartplay)';
    }
    data.panel = body.panel;
  }
  if (body.username !== undefined) {
    const username =
      typeof body.username === 'string' ? body.username.trim() : '';
    if (!username) return 'Usuário é obrigatório';
    data.username = username;
  }
  if (body.status !== undefined) {
    if (
      typeof body.status !== 'string' ||
      !VALID_STATUSES.includes(body.status)
    ) {
      return 'Status inválido (trial, active ou expired)';
    }
    data.status = body.status;
  }
  return null;
}

function buildSubscriptionUpdateInput(
  body: Record<string, unknown>,
  existingExpiresAt: Date
):
  | { data: Prisma.SubscriptionUpdateInput; nextPhone?: string }
  | { error: string } {
  const data: Prisma.SubscriptionUpdateInput = {};
  const coreErr = applyCoreSubscriptionFields(body, data);
  if (coreErr) return { error: coreErr };

  if (body.planName !== undefined)
    data.planName = buildOptionalString(body.planName);
  if (body.connections !== undefined) {
    data.connections =
      typeof body.connections === 'number' ? body.connections : null;
  }
  if (body.payUrl !== undefined) data.payUrl = buildOptionalString(body.payUrl);

  if (body.expiresAt !== undefined) {
    const expiresAt = new Date(String(body.expiresAt));
    if (isNaN(expiresAt.getTime())) return { error: 'Vencimento inválido' };
    data.expiresAt = expiresAt;
    if (expiresAt.getTime() !== existingExpiresAt.getTime()) {
      data.warnedAt = null;
      data.alertSentAt = null;
      data.expiryNoticeSentAt = null;
    }
  }

  return {
    data,
    nextPhone: typeof data.phone === 'string' ? data.phone : undefined,
  };
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const existing = await findSubscriptionById(id);
    if (!existing) {
      return NextResponse.json(
        { message: 'Assinatura não encontrada' },
        { status: 404 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const built = buildSubscriptionUpdateInput(body, existing.expiresAt);
    if ('error' in built) {
      return NextResponse.json({ message: built.error }, { status: 400 });
    }

    if (built.nextPhone && built.nextPhone !== existing.phone) {
      const contactId = await findContactIdByPhone(built.nextPhone);
      built.data.contact = contactId
        ? { connect: { id: contactId } }
        : { disconnect: true };
    }

    const subscription = await updateSubscriptionRecord(id, built.data);
    return NextResponse.json({ success: true, subscription });
  } catch (error: unknown) {
    logger.error(
      'Erro ao atualizar assinatura:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const existing = await findSubscriptionById(id);
    if (!existing) {
      return NextResponse.json(
        { message: 'Assinatura não encontrada' },
        { status: 404 }
      );
    }

    await deleteSubscriptionById(id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    logger.error(
      'Erro ao excluir assinatura:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
