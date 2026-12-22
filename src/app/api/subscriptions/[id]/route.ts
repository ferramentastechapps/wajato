import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  deleteSubscriptionById,
  findSubscriptionById,
  normalizeBrPhone,
  updateSubscriptionRecord,
  upsertContactForSubscription,
} from '@/lib/repositories/subscription-repository';
import { advanceContactCrmStage } from '@/lib/crm-pipeline';
import { notifyCineonSubscriptionActivated } from '@/lib/cineon-webhook';
import { isPaidSubscriptionExpired } from '@/lib/subscriptions-expiry';

const VALID_PANELS = ['painel_plus', 'smartplay'];
const VALID_STATUSES = ['trial', 'active', 'expired'];

function buildOptionalString(val: unknown): string | null {
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function parseConnections(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 1) return null;
  return Math.floor(num);
}

function validateSelectField(
  val: unknown,
  allowed: string[],
  errMsg: string
): { value: string } | { error: string } {
  if (typeof val !== 'string' || !allowed.includes(val)) {
    return { error: errMsg };
  }
  return { value: val };
}

function applyCoreSubscriptionFields(
  body: Record<string, unknown>,
  data: Prisma.SubscriptionUpdateInput
): string | null {
  if (body.phone !== undefined) {
    const phone = normalizeBrPhone(
      typeof body.phone === 'string' ? body.phone : ''
    );
    if (!phone) return 'Telefone inválido';
    data.phone = phone;
  }
  if (body.panel !== undefined) {
    const res = validateSelectField(
      body.panel,
      VALID_PANELS,
      'Painel inválido (painel_plus ou smartplay)'
    );
    if ('error' in res) return res.error;
    data.panel = res.value;
  }
  if (body.username !== undefined) {
    const username = buildOptionalString(body.username);
    if (!username) return 'Usuário é obrigatório';
    data.username = username;
  }
  if (body.status !== undefined) {
    const res = validateSelectField(
      body.status,
      VALID_STATUSES,
      'Status inválido (trial, active ou expired)'
    );
    if ('error' in res) return res.error;
    data.status = res.value;
  }
  return null;
}

function buildSubscriptionUpdateInput(
  body: Record<string, unknown>,
  existing: { expiresAt: Date; status: string }
):
  | { data: Prisma.SubscriptionUpdateInput; nextPhone?: string }
  | { error: string } {
  const data: Prisma.SubscriptionUpdateInput = {};
  const coreErr = applyCoreSubscriptionFields(body, data);
  if (coreErr) return { error: coreErr };

  if (body.planName !== undefined) {
    data.planName = buildOptionalString(body.planName);
  }
  if (body.connections !== undefined) {
    data.connections = parseConnections(body.connections);
  }
  if (body.payUrl !== undefined) data.payUrl = buildOptionalString(body.payUrl);

  if (body.expiresAt !== undefined) {
    const expiresAt = new Date(String(body.expiresAt));
    if (isNaN(expiresAt.getTime())) return { error: 'Vencimento inválido' };
    data.expiresAt = expiresAt;
    if (expiresAt.getTime() !== existing.expiresAt.getTime()) {
      data.warnedAt = null;
      data.alertSentAt = null;
      data.expiryNoticeSentAt = null;
      data.feedbackSentAt = null;
    }
  }

  if (data.status !== undefined || data.expiresAt !== undefined) {
    const targetStatus =
      typeof data.status === 'string' ? data.status : existing.status;
    const targetExpiresAt =
      data.expiresAt instanceof Date ? data.expiresAt : existing.expiresAt;
    if (isPaidSubscriptionExpired(targetStatus, targetExpiresAt)) {
      data.status = 'expired';
    }
  }

  return {
    data,
    nextPhone: typeof data.phone === 'string' ? data.phone : undefined,
  };
}

async function attachContactUpdateIfNeeded(params: {
  body: Record<string, unknown>;
  existing: { phone: string; contactId: string | null };
  nextPhone?: string;
  companyId: string | null;
  data: Prisma.SubscriptionUpdateInput;
}) {
  const hasExplicitName = params.body.name !== undefined;
  const hasExplicitPreferredInstance =
    params.body.preferredInstanceName !== undefined;
  if (
    !hasExplicitName &&
    !hasExplicitPreferredInstance &&
    params.nextPhone === undefined &&
    params.existing.contactId
  ) {
    return;
  }
  const contactId = await upsertContactForSubscription({
    phone: params.nextPhone ?? params.existing.phone,
    name: hasExplicitName ? buildOptionalString(params.body.name) : undefined,
    companyId: params.companyId,
    explicitName: hasExplicitName,
    preferredInstanceName: hasExplicitPreferredInstance
      ? buildOptionalString(params.body.preferredInstanceName)
      : undefined,
    explicitPreferredInstance: hasExplicitPreferredInstance,
  });
  params.data.contact = { connect: { id: contactId } };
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
    const built = buildSubscriptionUpdateInput(body, existing);
    if ('error' in built) {
      return NextResponse.json({ message: built.error }, { status: 400 });
    }

    await attachContactUpdateIfNeeded({
      body,
      existing,
      nextPhone: built.nextPhone,
      companyId: user.companyId ?? null,
      data: built.data,
    });

    const subscription = await updateSubscriptionRecord(id, built.data);
    if (typeof built.data.status === 'string') {
      const targetRole =
        built.data.status === 'active'
          ? 'SIGNED_UP'
          : built.data.status === 'expired'
            ? 'RECOVERY_REMARKETING'
            : 'TRIAL_GENERATED';
      await advanceContactCrmStage({
        contactId: subscription.contactId ?? undefined,
        phone: subscription.phone,
        targetRole,
      });
    }
    if (existing.status !== 'active' && subscription.status === 'active') {
      void notifyCineonSubscriptionActivated({
        subscriptionId: subscription.id,
        phone: subscription.phone,
        referralCode: subscription.contact?.referralCode,
      });
    }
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
  _request: Request,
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
