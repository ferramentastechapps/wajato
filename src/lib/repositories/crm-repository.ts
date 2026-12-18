import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

const CRM_CONTACT_SELECT = {
  id: true,
  name: true,
  phone: true,
  tags: true,
  value: true,
  notes: true,
  optOut: true,
  preferredInstanceName: true,
  createdAt: true,
  updatedAt: true,
  group: { select: { id: true, name: true } },
  company: { select: { id: true, name: true } },
} as const;

const DEFAULT_STAGES = [
  { name: 'Novos Leads', color: '#3b82f6', order: 0 },
  { name: 'Primeiro Contato', color: '#f59e0b', order: 1 },
  { name: 'Apresentação', color: '#a78bfa', order: 2 },
  { name: 'Negociação', color: '#6366f1', order: 3 },
  { name: 'Fechado / Ganho', color: '#10b981', order: 4 },
  { name: 'Perdido', color: '#ef4444', order: 5 },
];

export async function getCrmStagesAndUnassigned(
  contactWhere: Prisma.ContactWhereInput
) {
  const queryStages = () =>
    prisma.crmStage.findMany({
      orderBy: { order: 'asc' },
      include: {
        contacts: {
          where: contactWhere,
          select: CRM_CONTACT_SELECT,
          orderBy: { updatedAt: 'desc' },
        },
      },
    });

  let stages = await queryStages();
  if (stages.length === 0) {
    for (const ds of DEFAULT_STAGES) {
      await prisma.crmStage.create({ data: ds });
    }
    stages = await queryStages();
  }

  const unassignedContacts = await prisma.contact.findMany({
    where: { stageId: null, ...contactWhere },
    select: CRM_CONTACT_SELECT,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return { stages, unassignedContacts };
}

export async function moveCrmContactStage(
  contactId: string,
  stageId: string | null
) {
  return prisma.contact.update({
    where: { id: contactId },
    data: { stageId },
    select: CRM_CONTACT_SELECT,
  });
}

export async function updateCrmContactRecord(
  contactId: string,
  data: Prisma.ContactUpdateInput
) {
  return prisma.contact.update({
    where: { id: contactId },
    data,
    select: CRM_CONTACT_SELECT,
  });
}

export async function upsertCrmQuickLead(params: {
  cleanPhone: string;
  name?: string | null;
  value: number;
  tags: string[];
  notes?: string | null;
  stageId?: string | null;
  groupId?: string | null;
  preferredInstanceName?: string | null;
  companyId: string | null;
}) {
  const {
    cleanPhone,
    name,
    value,
    tags,
    notes,
    stageId,
    groupId,
    preferredInstanceName,
    companyId,
  } = params;

  return prisma.contact.upsert({
    where: { phone: cleanPhone },
    update: {
      name: name || null,
      value,
      tags,
      notes: notes || null,
      stageId: stageId || null,
      groupId: groupId || null,
      ...(preferredInstanceName !== undefined
        ? { preferredInstanceName: preferredInstanceName || null }
        : {}),
    },
    create: {
      phone: cleanPhone,
      name: name || null,
      value,
      tags,
      notes: notes || null,
      stageId: stageId || null,
      groupId: groupId || null,
      preferredInstanceName: preferredInstanceName || null,
      companyId,
    },
    select: CRM_CONTACT_SELECT,
  });
}

export async function reorderCrmStagesBatch(
  stages: Array<{ id: string; order: number }>
) {
  for (const item of stages) {
    await prisma.crmStage.update({
      where: { id: item.id },
      data: { order: item.order },
    });
  }
}

export async function saveCrmStageRecord(params: {
  id?: string | null;
  name: string;
  color: string;
  order: number;
}) {
  const { id, name, color, order } = params;
  if (id) {
    return prisma.crmStage.update({
      where: { id },
      data: { name, color, order },
    });
  }
  return prisma.crmStage.create({ data: { name, color, order } });
}

export async function deleteCrmStageRecord(id: string) {
  await prisma.contact.updateMany({
    where: { stageId: id },
    data: { stageId: null },
  });
  return prisma.crmStage.delete({ where: { id } });
}
