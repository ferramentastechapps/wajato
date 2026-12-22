import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  advanceContactCrmStage,
  getDefaultNewLeadStageId,
} from '@/lib/crm-pipeline';
import { notifyCineonSubscriptionActivated } from '@/lib/cineon-webhook';

export const SUBSCRIPTION_CONTACT_INCLUDE = {
  contact: {
    select: {
      id: true,
      name: true,
      phone: true,
      companyId: true,
      optOut: true,
      preferredInstanceName: true,
      referralCode: true,
    },
  },
} as const;

export function getPhoneCandidates(rawPhone: string): string[] {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return [];
  const candidates = new Set<string>([digits]);
  if (digits.startsWith('55') && digits.length >= 12) {
    candidates.add(digits.slice(2));
  } else if (digits.length === 10 || digits.length === 11) {
    candidates.add(`55${digits}`);
  }
  return Array.from(candidates);
}

export function normalizeBrPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (
    !digits.startsWith('55') &&
    (digits.length === 10 || digits.length === 11)
  ) {
    return `55${digits}`;
  }
  return digits;
}

async function resolveDefaultCompanyId(
  preferred?: string | null
): Promise<string | null> {
  if (preferred) return preferred;
  const def = await prisma.company.findFirst({
    where: { isDefault: true },
    select: { id: true },
  });
  return def?.id ?? null;
}

export async function upsertContactForSubscription(params: {
  phone: string;
  name?: string | null;
  companyId?: string | null;
  explicitName?: boolean;
  preferredInstanceName?: string | null;
  explicitPreferredInstance?: boolean;
}): Promise<string> {
  const candidates = getPhoneCandidates(params.phone);
  const existing = candidates.length
    ? await prisma.contact.findFirst({
        where: { phone: { in: candidates } },
        select: {
          id: true,
          name: true,
          companyId: true,
          preferredInstanceName: true,
        },
      })
    : null;

  const trimmedName =
    typeof params.name === 'string' && params.name.trim()
      ? params.name.trim()
      : null;
  const trimmedPreferred =
    typeof params.preferredInstanceName === 'string' &&
    params.preferredInstanceName.trim()
      ? params.preferredInstanceName.trim()
      : null;

  if (existing) {
    const updateData: Prisma.ContactUpdateInput = {};
    if (params.explicitName) {
      updateData.name = trimmedName;
    } else if (trimmedName && trimmedName !== existing.name) {
      updateData.name = trimmedName;
    }
    if (params.explicitPreferredInstance) {
      updateData.preferredInstanceName = trimmedPreferred;
    } else if (trimmedPreferred && !existing.preferredInstanceName) {
      updateData.preferredInstanceName = trimmedPreferred;
    }
    if (!existing.companyId) {
      const fallbackCompanyId = await resolveDefaultCompanyId(params.companyId);
      if (fallbackCompanyId) {
        updateData.company = { connect: { id: fallbackCompanyId } };
      }
    }
    if (Object.keys(updateData).length > 0) {
      await prisma.contact.update({
        where: { id: existing.id },
        data: updateData,
      });
    }
    return existing.id;
  }

  const fallbackCompanyId = await resolveDefaultCompanyId(params.companyId);
  const defaultStageId = await getDefaultNewLeadStageId();
  const created = await prisma.contact.create({
    data: {
      phone: normalizeBrPhone(params.phone),
      name: trimmedName,
      companyId: fallbackCompanyId,
      ...(defaultStageId ? { stageId: defaultStageId } : {}),
      ...(trimmedPreferred ? { preferredInstanceName: trimmedPreferred } : {}),
    },
    select: { id: true },
  });
  return created.id;
}

export async function listSubscriptions() {
  return prisma.subscription.findMany({
    orderBy: { expiresAt: 'asc' },
    include: SUBSCRIPTION_CONTACT_INCLUDE,
  });
}

export async function listSubscriptionInstanceOptions(
  companyId?: string | null
) {
  return prisma.whatsAppInstance.findMany({
    where:
      companyId !== undefined ? { companyId: companyId || '__none__' } : {},
    select: { name: true, status: true, isOfficial: true },
    orderBy: [{ status: 'asc' }, { isOfficial: 'desc' }, { name: 'asc' }],
  });
}

export async function createSubscriptionRecord(data: {
  phone: string;
  name?: string | null;
  companyId?: string | null;
  preferredInstanceName?: string | null;
  panel: string;
  username: string;
  planName: string | null;
  connections: number | null;
  expiresAt: Date;
  payUrl: string | null;
  status: string;
}) {
  const contactId = await upsertContactForSubscription({
    phone: data.phone,
    name: data.name,
    companyId: data.companyId,
    explicitName: Boolean(data.name && data.name.trim()),
    preferredInstanceName: data.preferredInstanceName,
    explicitPreferredInstance: data.preferredInstanceName !== undefined,
  });

  const trimmedTrialInstance =
    data.status === 'trial' && data.preferredInstanceName?.trim()
      ? data.preferredInstanceName.trim()
      : null;

  const createdSub = await prisma.subscription.create({
    data: {
      contactId,
      phone: normalizeBrPhone(data.phone),
      panel: data.panel,
      username: data.username,
      planName: data.planName,
      connections: data.connections,
      expiresAt: data.expiresAt,
      payUrl: data.payUrl,
      trialInstanceName: trimmedTrialInstance,
      status: data.status,
    },
    include: SUBSCRIPTION_CONTACT_INCLUDE,
  });

  const tagToEnsure =
    data.status === 'trial'
      ? 'teste-gerado'
      : data.status === 'active'
        ? 'assinante'
        : null;
  if (tagToEnsure) {
    const contactRow = await prisma.contact
      .findUnique({ where: { id: contactId }, select: { tags: true } })
      .catch(() => null);
    if (contactRow && !contactRow.tags.includes(tagToEnsure)) {
      await prisma.contact
        .update({
          where: { id: contactId },
          data: { tags: [...contactRow.tags, tagToEnsure] },
        })
        .catch(() => {});
    }
  }

  const targetRole =
    data.status === 'active'
      ? 'SIGNED_UP'
      : data.status === 'expired'
        ? 'RECOVERY_REMARKETING'
        : 'TRIAL_GENERATED';
  await advanceContactCrmStage({
    contactId,
    phone: data.phone,
    targetRole,
  });

  if (createdSub.status === 'active') {
    void notifyCineonSubscriptionActivated({
      subscriptionId: createdSub.id,
      phone: createdSub.phone,
      referralCode: createdSub.contact?.referralCode,
    });
  }

  return createdSub;
}

export async function findSubscriptionById(id: string) {
  return prisma.subscription.findUnique({ where: { id } });
}

export async function findContactIdByPhone(
  phone: string
): Promise<string | null> {
  const candidates = getPhoneCandidates(phone);
  if (candidates.length === 0) return null;
  const contact = await prisma.contact.findFirst({
    where: { phone: { in: candidates } },
    select: { id: true },
  });
  return contact?.id ?? null;
}

export async function updateSubscriptionRecord(
  id: string,
  data: Prisma.SubscriptionUpdateInput
) {
  return prisma.subscription.update({
    where: { id },
    data,
    include: SUBSCRIPTION_CONTACT_INCLUDE,
  });
}

export async function deleteSubscriptionById(id: string) {
  return prisma.subscription.delete({ where: { id } });
}

/**
 * Atualiza para `expired` todas as assinaturas pagas (`active`) cujo `expiresAt` já venceu.
 */
export async function expireOverdueSubscriptions(
  now: Date = new Date()
): Promise<number> {
  const result = await prisma.subscription.updateMany({
    where: {
      status: 'active',
      expiresAt: { lte: now },
    },
    data: { status: 'expired' },
  });
  if (result.count > 0) {
    logger.info(
      '[Assinaturas] Assinaturas pagas vencidas marcadas como expired',
      { count: result.count }
    );
  }
  return result.count;
}
