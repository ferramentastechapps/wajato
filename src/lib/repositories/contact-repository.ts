import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getDefaultNewLeadStageId } from '@/lib/crm-pipeline';

export interface UpsertSingleContactInput {
  cleanPhone: string;
  name?: string | null;
  tags?: string[];
  groupId?: string | null;
  stageId?: string | null;
  value?: number | null;
  notes?: string | null;
  targetCompanyId: string | null;
  preferredInstanceName?: string | null;
  optOut?: boolean;
  chatbotPausedUntil?: string | Date | null;
}

export async function listContactsWithStats(
  where: Prisma.ContactWhereInput,
  skip: number,
  take: number,
  exportCsv: boolean
) {
  const [contacts, total, groups] = await Promise.all([
    prisma.contact.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      ...(exportCsv ? {} : { skip, take }),
      include: {
        group: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, color: true } },
      },
    }),
    prisma.contact.count({ where }),
    prisma.contactGroup.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { contacts: true } } },
    }),
  ]);

  if (exportCsv) {
    return { contacts, total, groups, activeCount: 0, optOutCount: 0 };
  }

  const [activeCount, optOutCount] = await Promise.all([
    prisma.contact.count({ where: { ...where, optOut: false } }),
    prisma.contact.count({ where: { ...where, optOut: true } }),
  ]);

  return { contacts, total, groups, activeCount, optOutCount };
}

function buildOptionalCrmUpdateFields(input: UpsertSingleContactInput) {
  const pausedAt =
    input.chatbotPausedUntil !== undefined
      ? {
          chatbotPausedUntil: input.chatbotPausedUntil
            ? new Date(input.chatbotPausedUntil)
            : null,
        }
      : {};
  const optOutFields =
    typeof input.optOut === 'boolean'
      ? { optOut: input.optOut, optOutAt: input.optOut ? new Date() : null }
      : {};

  return {
    ...(input.stageId !== undefined ? { stageId: input.stageId || null } : {}),
    ...(input.value !== undefined ? { value: input.value || 0 } : {}),
    ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
    ...(input.targetCompanyId !== undefined
      ? { companyId: input.targetCompanyId }
      : {}),
    ...(input.preferredInstanceName !== undefined
      ? { preferredInstanceName: input.preferredInstanceName || null }
      : {}),
    ...optOutFields,
    ...pausedAt,
  };
}

function buildContactUpdateData(input: UpsertSingleContactInput) {
  return {
    name: input.name || null,
    tags: input.tags || [],
    groupId: input.groupId || null,
    ...buildOptionalCrmUpdateFields(input),
  };
}

function buildContactCreateData(input: UpsertSingleContactInput) {
  return {
    name: input.name || null,
    phone: input.cleanPhone,
    tags: input.tags || [],
    groupId: input.groupId || null,
    stageId: input.stageId || null,
    value: input.value || 0,
    notes: input.notes || null,
    companyId: input.targetCompanyId,
    preferredInstanceName: input.preferredInstanceName || null,
    optOut: input.optOut ?? false,
    optOutAt: input.optOut ? new Date() : null,
    chatbotPausedUntil: input.chatbotPausedUntil
      ? new Date(input.chatbotPausedUntil)
      : null,
  };
}

export async function upsertSingleContactRecord(
  input: UpsertSingleContactInput
) {
  const createStageId =
    input.stageId !== undefined
      ? input.stageId || null
      : await getDefaultNewLeadStageId();
  return prisma.contact.upsert({
    where: { phone: input.cleanPhone },
    update: buildContactUpdateData(input),
    create: buildContactCreateData({ ...input, stageId: createStageId }),
    include: {
      stage: { select: { id: true, name: true, color: true } },
      group: { select: { id: true, name: true } },
    },
  });
}

export async function deleteContactById(id: string) {
  return prisma.contact.delete({ where: { id } });
}

export async function deleteAllContacts() {
  return prisma.contact.deleteMany();
}

export async function deleteContactsByGroup(groupId: string) {
  return prisma.contact.deleteMany({ where: { groupId } });
}

export async function deleteUngroupedContacts() {
  return prisma.contact.deleteMany({ where: { groupId: null } });
}

export async function deleteNoWhatsappContacts() {
  return prisma.contact.deleteMany({
    where: { tags: { has: 'sem-whatsapp' } },
  });
}

export async function deleteContactsByIds(ids: string[]) {
  return prisma.contact.deleteMany({ where: { id: { in: ids } } });
}

export async function updateContactNotes(id: string, notes: string | null) {
  return prisma.contact.update({
    where: { id },
    data: { notes },
    select: { id: true, notes: true },
  });
}

export async function findContactNotesWithLogs(id: string) {
  return prisma.contact.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      notes: true,
      logs: {
        select: {
          id: true,
          status: true,
          sentAt: true,
          deliveredAt: true,
          readAt: true,
          campaign: { select: { id: true, name: true } },
        },
        orderBy: { sentAt: 'desc' },
        take: 20,
      },
    },
  });
}

export async function toggleContactOptOutRecord(id: string) {
  const contact = await prisma.contact.findUnique({
    where: { id },
    select: { id: true, optOut: true },
  });
  if (!contact) return null;

  const newOptOut = !contact.optOut;
  const updated = await prisma.contact.update({
    where: { id },
    data: {
      optOut: newOptOut,
      optOutAt: newOptOut ? new Date() : null,
    },
    select: { id: true, optOut: true, optOutAt: true },
  });
  return { newOptOut, updated };
}

export async function findContactByPhoneForCheck(cleanPhone: string) {
  return prisma.contact.findUnique({
    where: { phone: cleanPhone },
    select: {
      id: true,
      name: true,
      optOut: true,
      optOutAt: true,
      group: { select: { id: true, name: true } },
      tags: true,
      createdAt: true,
    },
  });
}

export async function listNamedContactsForDuplicates() {
  return prisma.contact.findMany({
    where: { name: { not: null } },
    select: {
      id: true,
      name: true,
      phone: true,
      tags: true,
      groupId: true,
      group: { select: { id: true, name: true } },
      optOut: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { name: 'asc' },
  });
}

export async function listContactGroups() {
  return prisma.contactGroup.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { contacts: true } } },
  });
}

export async function upsertContactGroup(
  name: string,
  description?: string | null
) {
  return prisma.contactGroup.upsert({
    where: { name },
    update: { description: description || null },
    create: { name, description: description || null },
  });
}

export async function updateContactGroup(
  id: string,
  name: string,
  description?: string | null
) {
  return prisma.contactGroup.update({
    where: { id },
    data: { name, description: description ?? null },
    include: { _count: { select: { contacts: true } } },
  });
}

export async function deleteContactGroup(id: string) {
  return prisma.contactGroup.delete({ where: { id } });
}

export async function listContactSegments() {
  return prisma.contactSegment.findMany({
    orderBy: { createdAt: 'desc' },
  });
}

export async function findContactSegmentByName(name: string) {
  return prisma.contactSegment.findUnique({ where: { name } });
}

export async function saveContactSegment(input: {
  id?: string | null;
  name: string;
  description?: string | null;
  filters: Prisma.InputJsonValue;
}) {
  if (input.id) {
    return prisma.contactSegment.update({
      where: { id: input.id },
      data: {
        name: input.name,
        description: input.description,
        filters: input.filters,
      },
    });
  }
  return prisma.contactSegment.create({
    data: {
      name: input.name,
      description: input.description,
      filters: input.filters,
    },
  });
}

export async function countLinkedCampaignsForSegment(segmentId: string) {
  return prisma.campaign.count({ where: { segmentId } });
}

export async function deleteContactSegmentRecord(id: string) {
  return prisma.contactSegment.delete({ where: { id } });
}

export async function moveContactsToGroupRecord(
  ids: string[],
  groupId: string | null
) {
  if (groupId) {
    const group = await prisma.contactGroup.findUnique({
      where: { id: groupId },
    });
    if (!group) return { notFound: true as const, count: 0 };
  }

  const result = await prisma.contact.updateMany({
    where: { id: { in: ids } },
    data: { groupId: groupId || null },
  });
  return { notFound: false as const, count: result.count };
}
