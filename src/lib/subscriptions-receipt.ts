import { prisma } from './prisma';
import { logger } from './logger';
import { advanceContactCrmStage } from './crm-pipeline';
import { notifyCineonSubscriptionActivated } from './cineon-webhook';
import {
  getPhoneCandidates,
  normalizeBrPhone,
  upsertContactForSubscription,
} from './repositories/subscription-repository';
import { findConversationCheckoutLink } from './chatbot/checkout-link';
import type { SubscriptionPanel } from './subscriptions';
import { addMonthsEndOfDayBRT } from './subscriptions-expiry';

export interface ReceiptPaymentInput {
  phone: string;
  contactName?: string | null;
  instanceName?: string | null;
  months?: number | null;
  connections?: number | null;
  planName?: string | null;
  username?: string | null;
  panel?: string | null;
  payUrl?: string | null;
  conversationText?: string | null;
}

export interface ReceiptPaymentOutcome {
  success: boolean;
  subscriptionId?: string;
  isNewSubscriber: boolean;
  createdNewRecord: boolean;
  username?: string;
  panel?: SubscriptionPanel;
  planName?: string;
  connections?: number;
  expiresAt?: Date;
  payUrl?: string | null;
}

function toPanelSlug(panel: string): SubscriptionPanel {
  return panel.toLowerCase().includes('plus') ? 'painel_plus' : 'smartplay';
}

function clampInt(
  raw: number | null | undefined,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min) return fallback;
  return Math.min(Math.floor(n), max);
}

function buildReceiptPlanLabel(months: number, connections: number): string {
  const dur = months === 1 ? '1 mês' : `${months} meses`;
  const screens = connections === 1 ? '1 tela' : `${connections} telas`;
  return `${dur} — ${screens}`;
}

function resolveReceiptPanel(
  requestedPanel: string | null | undefined,
  payUrl: string | null,
  existingPanel: string | undefined
): SubscriptionPanel {
  if (requestedPanel?.trim()) return toPanelSlug(requestedPanel);
  if (payUrl && /painelplus/i.test(payUrl)) return 'painel_plus';
  return existingPanel === 'smartplay' ? 'smartplay' : 'painel_plus';
}

async function resolveCompanyIdForReceipt(
  instanceName?: string | null
): Promise<string | null> {
  if (!instanceName) return null;
  try {
    const inst = await prisma.whatsAppInstance?.findUnique?.({
      where: { name: instanceName },
      select: { companyId: true },
    });
    return inst?.companyId ?? null;
  } catch {
    return null;
  }
}

async function applySubscriberTagAndReadReferral(
  contactId: string
): Promise<string | null> {
  try {
    const contact = await prisma.contact.findUnique({
      where: { id: contactId },
      select: { tags: true, referralCode: true },
    });
    if (!contact) return null;
    const tags = contact.tags || [];
    if (!tags.includes('assinante')) {
      await prisma.contact.update({
        where: { id: contactId },
        data: { tags: [...tags, 'assinante'] },
      });
    }
    return contact.referralCode ?? null;
  } catch {
    return null;
  }
}

async function extractUsernameFromContactNotes(
  contactId: string
): Promise<string | null> {
  try {
    const contact = await prisma.contact.findUnique({
      where: { id: contactId },
      select: { notes: true },
    });
    const match = contact?.notes?.match(
      /login\s+(?:painel\s+plus|smartplay|sigma)\s*:\s*([^\s,\n]+)/i
    );
    return match?.[1]?.trim() || null;
  } catch {
    return null;
  }
}

async function findSubscriptionForReceipt(
  candidates: string[],
  username?: string | null
) {
  if (candidates.length > 0) {
    const byPhone = await prisma.subscription.findFirst({
      where: { phone: { in: candidates } },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    });
    if (byPhone) return byPhone;
  }
  const cleanUser = username?.trim();
  if (!cleanUser) return null;
  return prisma.subscription.findFirst({
    where: { username: cleanUser },
    orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
  });
}

async function activateExistingSubscription(params: {
  existing: NonNullable<Awaited<ReturnType<typeof findSubscriptionForReceipt>>>;
  contactId: string;
  normPhone: string;
  panel: SubscriptionPanel;
  usernameInput?: string | null;
  planName: string;
  connections: number;
  months: number;
  payUrl: string | null;
  referralCode?: string | null;
}): Promise<ReceiptPaymentOutcome> {
  const { existing, contactId, normPhone, panel, planName, connections } =
    params;
  const now = new Date();
  const base =
    existing.status !== 'trial' && existing.expiresAt.getTime() > now.getTime()
      ? existing.expiresAt
      : now;
  const expiresAt = addMonthsEndOfDayBRT(base, params.months);
  const nextUsername = params.usernameInput?.trim() || existing.username;

  await prisma.subscription.update({
    where: { id: existing.id },
    data: {
      contactId: existing.contactId ?? contactId,
      status: 'active',
      panel,
      username: nextUsername,
      planName,
      connections,
      expiresAt,
      ...(params.payUrl ? { payUrl: params.payUrl } : {}),
      warnedAt: null,
      alertSentAt: null,
      expiryNoticeSentAt: null,
    },
  });

  const isNewSubscriber = existing.status !== 'active';

  await advanceContactCrmStage({
    contactId,
    phone: normPhone,
    targetRole: 'SIGNED_UP',
  });

  if (isNewSubscriber) {
    void notifyCineonSubscriptionActivated({
      subscriptionId: existing.id,
      phone: normPhone,
      referralCode: params.referralCode,
    });
  }

  return {
    success: true,
    subscriptionId: existing.id,
    isNewSubscriber,
    createdNewRecord: false,
    username: nextUsername,
    panel,
    planName,
    connections,
    expiresAt,
    payUrl: params.payUrl,
  };
}

async function createNewReceiptSubscription(params: {
  contactId: string;
  normPhone: string;
  panel: SubscriptionPanel;
  usernameInput?: string | null;
  planName: string;
  connections: number;
  months: number;
  payUrl: string | null;
  referralCode?: string | null;
}): Promise<ReceiptPaymentOutcome> {
  const { contactId, normPhone, panel, planName, connections, payUrl } = params;
  const notesUsername = await extractUsernameFromContactNotes(contactId);
  const finalUsername =
    params.usernameInput?.trim() ||
    notesUsername ||
    `cliente_${normPhone.slice(-4)}`;
  const expiresAt = addMonthsEndOfDayBRT(new Date(), params.months);

  const created = await prisma.subscription.create({
    data: {
      contactId,
      phone: normPhone,
      panel,
      username: finalUsername,
      planName,
      connections,
      expiresAt,
      payUrl,
      status: 'active',
    },
  });

  await advanceContactCrmStage({
    contactId,
    phone: normPhone,
    targetRole: 'SIGNED_UP',
  });

  void notifyCineonSubscriptionActivated({
    subscriptionId: created.id,
    phone: normPhone,
    referralCode: params.referralCode,
  });

  return {
    success: true,
    subscriptionId: created.id,
    isNewSubscriber: true,
    createdNewRecord: true,
    username: finalUsername,
    panel,
    planName,
    connections,
    expiresAt,
    payUrl,
  };
}

/**
 * Confirma pagamento a partir de um comprovante enviado no WhatsApp:
 * ativa/renova assinatura existente ou cria uma nova se for cliente novo,
 * vincula o link de checkout da conversa (se houver) e move o contato para Assinou / Ganho.
 */
export async function confirmSubscriptionFromReceipt(
  input: ReceiptPaymentInput
): Promise<ReceiptPaymentOutcome> {
  try {
    const normPhone = normalizeBrPhone(input.phone);
    const candidates = getPhoneCandidates(input.phone);
    if (!normPhone) {
      return {
        success: false,
        isNewSubscriber: false,
        createdNewRecord: false,
      };
    }

    const companyId = await resolveCompanyIdForReceipt(input.instanceName);
    const contactId = await upsertContactForSubscription({
      phone: normPhone,
      name: input.contactName,
      companyId,
      explicitName: false,
      preferredInstanceName: input.instanceName,
      explicitPreferredInstance: false,
    });
    const referralCode = await applySubscriberTagAndReadReferral(contactId);

    const existing = await findSubscriptionForReceipt(
      candidates,
      input.username
    );
    const months = clampInt(input.months, 1, 24, 1);
    const connections = clampInt(
      input.connections,
      1,
      10,
      clampInt(existing?.connections, 1, 10, 1)
    );
    const planName =
      input.planName?.trim() || buildReceiptPlanLabel(months, connections);
    const payUrl =
      input.payUrl?.trim() ||
      existing?.payUrl ||
      (await findConversationCheckoutLink(normPhone, input.conversationText)) ||
      null;
    const panel = resolveReceiptPanel(input.panel, payUrl, existing?.panel);

    if (existing) {
      return activateExistingSubscription({
        existing,
        contactId,
        normPhone,
        panel,
        usernameInput: input.username,
        planName,
        connections,
        months,
        payUrl,
        referralCode,
      });
    }

    return createNewReceiptSubscription({
      contactId,
      normPhone,
      panel,
      usernameInput: input.username,
      planName,
      connections,
      months,
      payUrl,
      referralCode,
    });
  } catch (error: unknown) {
    logger.error(
      '[Assinaturas] Erro ao confirmar pagamento por comprovante',
      error instanceof Error ? error : { error: String(error) }
    );
    return {
      success: false,
      isNewSubscriber: false,
      createdNewRecord: false,
    };
  }
}
