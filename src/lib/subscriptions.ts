import { prisma } from './prisma';
import { logger } from './logger';
import { evolutionApi } from './evolution';
import { advanceContactCrmStage } from './crm-pipeline';
import { notifyCineonSubscriptionActivated } from './cineon-webhook';
import {
  pickInstanceWithFallback,
  runExpiryWarnings,
} from './subscriptions-warnings';
import { toEndOfDayBRT } from './subscriptions-expiry';
import { expireOverdueSubscriptions } from './repositories/subscription-repository';

export { expireOverdueSubscriptions, runExpiryWarnings };
export {
  confirmSubscriptionFromReceipt,
  type ReceiptPaymentInput,
  type ReceiptPaymentOutcome,
} from './subscriptions-receipt';

export type SubscriptionPanel = 'painel_plus' | 'smartplay';
export type SubscriptionStatus = 'trial' | 'active' | 'expired';

/** Painel exibido no código ('Painel Plus' | 'SmartPlay' | 'Sigma') -> slug do banco */
export function panelSlug(panel: string): SubscriptionPanel {
  return panel.toLowerCase().includes('plus') ? 'painel_plus' : 'smartplay';
}

export function panelLabel(panel: string): string {
  return panel === 'painel_plus' ? 'Painel Plus' : 'SmartPlay';
}

/**
 * Converte a data de vencimento que vem dos painéis para Date.
 * Sem fuso explícito, assume -03:00 (BRT).
 */
export function parsePanelDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  const brtMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (brtMatch) {
    const d = new Date(
      `${brtMatch[1]}-${brtMatch[2]}-${brtMatch[3]}T${brtMatch[4]}:${brtMatch[5]}:${brtMatch[6] || '00'}-03:00`
    );
    return isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? null : d;
}

export interface TrialSubscriptionInput {
  phone: string;
  contactId?: string | null;
  panel: string;
  username: string;
  planName?: string | null;
  connections?: number | null;
  expiresAt: unknown;
  payUrl?: string | null;
  trialInstanceName?: string | null;
}

async function upsertTrialSubscriptionRecord(
  input: TrialSubscriptionInput,
  normPhone: string,
  expiresAt: Date
): Promise<void> {
  const panel = panelSlug(input.panel);
  const trialInstanceName = input.trialInstanceName?.trim() || null;
  const existing = await prisma.subscription.findFirst({
    where: { phone: normPhone, username: input.username },
    orderBy: { createdAt: 'desc' },
  });

  if (
    existing?.status === 'active' &&
    existing.expiresAt.getTime() > Date.now()
  ) {
    return;
  }

  if (existing) {
    await prisma.subscription.update({
      where: { id: existing.id },
      data: {
        contactId: input.contactId ?? existing.contactId,
        panel,
        planName: input.planName ?? existing.planName,
        connections: input.connections ?? existing.connections,
        expiresAt,
        payUrl: input.payUrl ?? existing.payUrl,
        ...(trialInstanceName ? { trialInstanceName } : {}),
        status: 'trial',
        warnedAt: null,
        alertSentAt: null,
        expiryNoticeSentAt: null,
        feedbackSentAt: null,
      },
    });
    return;
  }

  await prisma.subscription.create({
    data: {
      contactId: input.contactId ?? null,
      phone: normPhone,
      panel,
      username: input.username,
      planName: input.planName ?? null,
      connections: input.connections ?? null,
      expiresAt,
      payUrl: input.payUrl ?? null,
      trialInstanceName,
      status: 'trial',
    },
  });
}

export async function recordTrialSubscription(
  input: TrialSubscriptionInput
): Promise<void> {
  try {
    const normPhone = input.phone.replace(/\D/g, '');
    const parsedExpiresAt = parsePanelDate(input.expiresAt);
    const expiresAt = parsedExpiresAt ? toEndOfDayBRT(parsedExpiresAt) : null;
    if (!normPhone || !input.username || !expiresAt) {
      logger.warn(
        '[Assinaturas] Teste sem telefone, usuário ou vencimento válido — não registrado',
        {
          phone: normPhone,
          username: input.username,
          expiresAt: input.expiresAt,
        }
      );
      return;
    }

    await upsertTrialSubscriptionRecord(input, normPhone, expiresAt);
    await advanceContactCrmStage({
      contactId: input.contactId ?? undefined,
      phone: normPhone,
      targetRole: 'TRIAL_GENERATED',
    });
  } catch (error: unknown) {
    logger.error(
      '[Assinaturas] Erro ao registrar teste como assinatura',
      error instanceof Error ? error : { error: String(error) }
    );
  }
}

export type PaidRenewalSource = 'sigma' | 'manual' | 'painel-plus';

export interface PaidRenewalInput {
  subscriptionId?: string;
  username: string;
  panel?: string;
  expiresAt?: unknown;
  planName?: string | null;
  connections?: number | null;
  source?: PaidRenewalSource;
  sendConfirmation?: boolean;
  preferredInstanceName?: string | null;
}

async function sendRenewalConfirmation(params: {
  subscriptionId: string;
  phone: string;
  username: string;
  planName: string | null;
  companyId?: string | null;
  optOut?: boolean | null;
  preferredInstanceName?: string | null;
  expiresAt: Date | null;
  source: PaidRenewalSource;
}): Promise<'sent' | 'updated'> {
  const {
    subscriptionId,
    phone,
    username,
    planName,
    companyId,
    optOut,
    preferredInstanceName,
    expiresAt,
    source,
  } = params;

  if (optOut) {
    logger.info(
      '[Assinaturas] Renovação registrada, mas contato em opt-out — confirmação não enviada',
      { subscriptionId, username, source }
    );
    return 'updated';
  }

  const instance = await pickInstanceWithFallback(
    companyId,
    phone,
    preferredInstanceName
  );
  if (!instance) {
    logger.warn(
      '[Assinaturas] Renovação registrada, mas sem instância WhatsApp conectada — confirmação não enviada',
      { subscriptionId, username, companyId, source }
    );
    return 'updated';
  }

  const planLine = planName
    ? `Seu plano: ${planName}`
    : 'Seu plano foi renovado com sucesso!';
  const message = `✅ Obrigado por manter seu Cine On ativo!\n\n${planLine}\nUsuário: ${username}\n\nQualquer dúvida, fale com a gente.`;

  await evolutionApi.sendTextMessage(instance.name, phone, message);
  logger.info('[Assinaturas] Confirmação de pagamento enviada', {
    subscriptionId,
    username,
    instance: instance.name,
    expiresAt,
    source,
  });
  return 'sent';
}

function isRenewalExtension(
  currentExpiry: Date | null,
  nextExpiry: Date | null
): boolean {
  if (!nextExpiry) return false;
  return !currentExpiry || nextExpiry.getTime() > currentExpiry.getTime();
}

async function persistPaidRenewalUpdate(
  existingId: string,
  expiresAt: Date | null,
  input: PaidRenewalInput,
  nextUsername: string
): Promise<void> {
  await prisma.subscription.update({
    where: { id: existingId },
    data: {
      status: 'active',
      username: nextUsername,
      ...(input.panel ? { panel: input.panel } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      ...(input.planName ? { planName: input.planName } : {}),
      ...(input.connections != null ? { connections: input.connections } : {}),
      warnedAt: null,
    },
  });
}

async function findSubscriptionForRenewal(
  subscriptionId: string | undefined,
  username: string
) {
  const contactSelect = {
    contact: {
      select: {
        id: true,
        companyId: true,
        optOut: true,
        preferredInstanceName: true,
        referralCode: true,
      },
    },
  };
  if (subscriptionId) {
    return prisma.subscription.findUnique({
      where: { id: subscriptionId },
      include: contactSelect,
    });
  }
  return prisma.subscription.findFirst({
    where: { username },
    orderBy: { createdAt: 'desc' },
    include: contactSelect,
  });
}

export async function recordPaidRenewal(
  input: PaidRenewalInput
): Promise<'sent' | 'updated' | 'skipped' | 'not_found'> {
  const source = input.source ?? 'sigma';
  try {
    const username = String(input.username || '').trim();
    if (!username && !input.subscriptionId) return 'not_found';

    const existing = await findSubscriptionForRenewal(
      input.subscriptionId,
      username
    );
    if (!existing) {
      logger.warn(
        '[Assinaturas] Pagamento confirmado sem assinatura registrada — nada a atualizar',
        { username, subscriptionId: input.subscriptionId, source }
      );
      return 'not_found';
    }

    const parsedExpiresAt = parsePanelDate(input.expiresAt);
    const expiresAt = parsedExpiresAt ? toEndOfDayBRT(parsedExpiresAt) : null;
    const alreadyActive =
      source !== 'manual' &&
      !isRenewalExtension(existing.expiresAt, expiresAt) &&
      existing.status === 'active' &&
      existing.expiresAt.getTime() > Date.now();
    if (alreadyActive) {
      logger.info(
        '[Assinaturas] Pagamento já aplicado — envio pulado (duplicado)',
        { subscriptionId: existing.id, username, source }
      );
      return 'skipped';
    }

    const finalUsername = username || existing.username;
    await persistPaidRenewalUpdate(
      existing.id,
      expiresAt,
      input,
      finalUsername
    );
    await advanceContactCrmStage({
      contactId: existing.contact?.id ?? undefined,
      phone: existing.phone,
      targetRole: 'SIGNED_UP',
    });

    if (existing.status !== 'active') {
      void notifyCineonSubscriptionActivated({
        subscriptionId: existing.id,
        phone: existing.phone,
        referralCode: existing.contact?.referralCode,
      });
    }

    if (input.sendConfirmation === false) return 'updated';

    return await sendRenewalConfirmation({
      subscriptionId: existing.id,
      phone: existing.phone,
      username: finalUsername,
      planName: input.planName || existing.planName,
      companyId: existing.contact?.companyId,
      optOut: existing.contact?.optOut,
      preferredInstanceName:
        input.preferredInstanceName !== undefined
          ? input.preferredInstanceName
          : (existing.contact?.preferredInstanceName ?? null),
      expiresAt,
      source,
    });
  } catch (error: unknown) {
    logger.error(
      '[Assinaturas] Erro ao processar pagamento confirmado',
      error instanceof Error ? error : { error: String(error) }
    );
    return 'skipped';
  }
}

export async function recordExpiredFromSigma(username: string): Promise<void> {
  try {
    const name = String(username || '').trim();
    if (!name) return;
    const existing = await prisma.subscription.findFirst({
      where: { username: name },
      orderBy: { createdAt: 'desc' },
    });
    if (!existing || existing.status !== 'active') return;
    await prisma.subscription.update({
      where: { id: existing.id },
      data: { status: 'expired' },
    });
    await advanceContactCrmStage({
      contactId: existing.contactId ?? undefined,
      phone: existing.phone,
      targetRole: 'RECOVERY_REMARKETING',
    });
    logger.info(
      '[Assinaturas] Assinatura marcada como vencida pelo webhook do Sigma',
      { subscriptionId: existing.id, username: name }
    );
  } catch (error: unknown) {
    logger.error(
      '[Assinaturas] Erro ao processar vencimento do Sigma',
      error instanceof Error ? error : { error: String(error) }
    );
  }
}
