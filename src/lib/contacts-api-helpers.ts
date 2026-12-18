import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { evolutionApi } from '@/lib/evolution';
import { getDefaultNewLeadStageId } from '@/lib/crm-pipeline';

interface SessionUserScope {
  role: string;
  companyId?: string | null;
}

export interface ContactCsvExportRow {
  name?: string | null;
  phone: string;
  group?: { name?: string | null } | null;
  tags?: string[] | null;
  optOut?: boolean | null;
  createdAt: Date | string;
}

export interface ImportContactInput {
  phone?: string | null;
  name?: string | null;
  tags?: string[] | null;
  groupName?: string | null;
}

export function buildContactsWhere(
  user: SessionUserScope,
  searchParams: URLSearchParams
): Prisma.ContactWhereInput {
  const search = searchParams.get('search') || '';
  const groupId = searchParams.get('groupId') || '';
  const statusFilter = searchParams.get('status') || '';

  const where: Prisma.ContactWhereInput = {};

  if (user.role !== 'ADMIN') {
    where.companyId = user.companyId || '__none__';
  } else if (searchParams.get('companyId')) {
    where.companyId = searchParams.get('companyId');
  }

  if (groupId) {
    where.groupId = groupId;
  }

  if (statusFilter === 'active') {
    where.optOut = false;
  } else if (statusFilter === 'optout') {
    where.optOut = true;
  } else if (statusFilter === 'no_whatsapp') {
    where.tags = { has: 'sem-whatsapp' };
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ];
  }

  return where;
}

export function formatContactsCsvResponse(
  contacts: ContactCsvExportRow[]
): Response {
  const header = 'nome,telefone,grupo,tags,status,criado_em';
  const rows = contacts.map((c) =>
    [
      `"${(c.name || '').replace(/"/g, '""')}"`,
      c.phone,
      `"${(c.group?.name || '').replace(/"/g, '""')}"`,
      `"${(c.tags || []).join('|').replace(/"/g, '""')}"`,
      c.optOut ? 'opt-out' : 'ativo',
      new Date(c.createdAt).toLocaleDateString('pt-BR'),
    ].join(',')
  );
  const csv = [header, ...rows].join('\n');
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="contatos_${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

export async function importContactsBatch(
  contacts: ImportContactInput[],
  defaultGroupId?: string | null
): Promise<{ count: number }> {
  const uniqueGroupNames: string[] = Array.from(
    new Set(
      contacts
        .map((c) => c.groupName?.trim())
        .filter(
          (name): name is string => typeof name === 'string' && name !== ''
        )
    )
  );

  const groupMap: Record<string, string> = {};
  for (const name of uniqueGroupNames) {
    let group = await prisma.contactGroup.findUnique({ where: { name } });
    if (!group) {
      group = await prisma.contactGroup.create({
        data: {
          name,
          description: 'Criado automaticamente via importação CSV',
        },
      });
    }
    groupMap[name] = group.id;
  }

  const formattedContacts = contacts
    .filter((item): item is ImportContactInput & { phone: string } =>
      Boolean(item.phone)
    )
    .map((item) => {
      let finalGroupId = defaultGroupId || null;
      if (item.groupName && typeof item.groupName === 'string') {
        const gName = item.groupName.trim();
        if (gName && groupMap[gName]) {
          finalGroupId = groupMap[gName];
        }
      }

      return {
        phone: evolutionApi.formatPhone(item.phone),
        name: item.name || null,
        tags: item.tags || [],
        groupId: finalGroupId,
      };
    })
    .filter((item) => item.phone !== '');

  // Busca contatos existentes para não sobrescrever grupo
  const existingPhones = new Set(
    (
      await prisma.contact.findMany({
        where: { phone: { in: formattedContacts.map((c) => c.phone) } },
        select: { phone: true },
      })
    ).map((c) => c.phone)
  );

  const defaultStageId = await getDefaultNewLeadStageId();

  // Só cria contatos novos (não existentes)
  const newContacts = formattedContacts
    .filter((c) => !existingPhones.has(c.phone))
    .map((c) => ({
      ...c,
      ...(defaultStageId ? { stageId: defaultStageId } : {}),
    }));

  return prisma.contact.createMany({
    data: newContacts,
    skipDuplicates: true,
  });
}
