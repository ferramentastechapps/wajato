import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

const SUBSCRIPTION_CONTACT_INCLUDE = {
  contact: {
    select: { id: true, name: true, phone: true, companyId: true },
  },
} as const;

export async function listSubscriptions() {
  return prisma.subscription.findMany({
    orderBy: { expiresAt: 'asc' },
    include: SUBSCRIPTION_CONTACT_INCLUDE,
  });
}

export async function createSubscriptionRecord(data: {
  phone: string;
  panel: string;
  username: string;
  planName: string | null;
  connections: number | null;
  expiresAt: Date;
  payUrl: string | null;
  status: string;
}) {
  const contact = await prisma.contact.findUnique({
    where: { phone: data.phone },
    select: { id: true },
  });

  return prisma.subscription.create({
    data: {
      contactId: contact?.id ?? null,
      phone: data.phone,
      panel: data.panel,
      username: data.username,
      planName: data.planName,
      connections: data.connections,
      expiresAt: data.expiresAt,
      payUrl: data.payUrl,
      status: data.status,
    },
    include: SUBSCRIPTION_CONTACT_INCLUDE,
  });
}

export async function findSubscriptionById(id: string) {
  return prisma.subscription.findUnique({ where: { id } });
}

export async function findContactIdByPhone(
  phone: string
): Promise<string | null> {
  const contact = await prisma.contact.findUnique({
    where: { phone },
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
