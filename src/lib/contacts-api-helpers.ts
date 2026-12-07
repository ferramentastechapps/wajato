import { prisma } from '@/lib/prisma';
import { evolutionApi } from '@/lib/evolution';

interface SessionUserScope {
  role: string;
  companyId?: string | null;
}

export function buildContactsWhere(
  user: SessionUserScope,
  searchParams: URLSearchParams
): any {
  const search = searchParams.get('search') || '';
  const groupId = searchParams.get('groupId') || '';
  const statusFilter = searchParams.get('status') || '';

  const where: any = {};

  if (user.role !== 'ADMIN') {
    if (user.companyId) {
      where.companyId = user.companyId;
    } else {
      where.companyId = '__none__';
    }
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

export function formatContactsCsvResponse(contacts: any[]): Response {
  const header = 'nome,telefone,grupo,tags,status,criado_em';
  const rows = contacts.map((c: any) =>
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
  contacts: any[],
  defaultGroupId?: string | null
): Promise<{ count: number }> {
  // 1. Identifica nomes de grupos únicos contidos nas linhas do CSV
  const uniqueGroupNames: string[] = Array.from(
    new Set(
      contacts
        .map((c: any) => c.groupName?.trim())
        .filter(
          (name: any): name is string => typeof name === 'string' && name !== ''
        )
    )
  );

  // 2. Resolve ou cria os grupos e mapeia seus IDs
  const groupMap: Record<string, string> = {};
  for (const name of uniqueGroupNames) {
    let group = await prisma.contactGroup.findUnique({
      where: { name },
    });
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

  // 3. Formata contatos mapeando o groupId
  const formattedContacts = contacts
    .filter((item: any) => item.phone)
    .map((item: any) => {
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
    .filter((item: any) => item.phone !== '');

  // 4. Salva em lote de forma otimizada
  return prisma.contact.createMany({
    data: formattedContacts,
    skipDuplicates: true,
  });
}
