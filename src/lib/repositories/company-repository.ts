import { prisma } from '@/lib/prisma';

const COMPANY_COUNTS_INCLUDE = {
  _count: {
    select: {
      campaigns: true,
      contacts: true,
    },
  },
} as const;

export interface CompanyMutationInput {
  name: string;
  segment?: string | null;
  description: string;
  productsServices: string;
  faq?: string | null;
  policies?: string | null;
  contactInfo?: string | null;
  toneOfVoice?: string | null;
  aiInstructions?: string | null;
  isDefault?: boolean;
}

export async function listCompaniesEnsureDefault() {
  const count = await prisma.company.count();
  if (count === 0) {
    await prisma.company.create({
      data: {
        name: 'Minha Empresa',
        segment: 'Geral',
        description: 'Empresa de atendimento e vendas.',
        productsServices:
          'Produtos e serviços de alta qualidade com preços competitivos.',
        faq: 'Perguntas Frequentes:\n- Quais as formas de pagamento? Aceitamos PIX, Cartão de Crédito e Boleto.\n- Qual o prazo de entrega? De 2 a 5 dias úteis.',
        policies:
          'Formas de pagamento: PIX com 5% de desconto, Cartão em até 12x.\nGarantia incondicional de 7 dias.',
        contactInfo:
          'WhatsApp de Suporte Humano: mesmo canal.\nHorário de Atendimento: Segunda a Sexta das 08h às 18h.',
        toneOfVoice: 'Amigável, consultivo e prestativo',
        aiInstructions:
          'Atenda o cliente sempre pelo nome se souber. Tire dúvidas com base no catálogo e FAQ. Caso o cliente queira fechar negócio, oriente os próximos passos.',
        isDefault: true,
      },
    });
  }

  return prisma.company.findMany({
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    include: COMPANY_COUNTS_INCLUDE,
  });
}

export async function createCompanyRecord(data: CompanyMutationInput) {
  const totalCompanies = await prisma.company.count();
  const shouldBeDefault = Boolean(data.isDefault || totalCompanies === 0);

  if (shouldBeDefault) {
    await prisma.company.updateMany({
      where: { isDefault: true },
      data: { isDefault: false },
    });
  }

  return prisma.company.create({
    data: {
      name: data.name,
      segment: data.segment || null,
      description: data.description,
      productsServices: data.productsServices,
      faq: data.faq || null,
      policies: data.policies || null,
      contactInfo: data.contactInfo || null,
      toneOfVoice: data.toneOfVoice || 'Amigável e profissional',
      aiInstructions: data.aiInstructions || null,
      isDefault: shouldBeDefault,
    },
  });
}

export async function findCompanyWithCounts(id: string) {
  return prisma.company.findUnique({
    where: { id },
    include: COMPANY_COUNTS_INCLUDE,
  });
}

export async function updateCompanyRecord(
  id: string,
  data: CompanyMutationInput
) {
  if (data.isDefault) {
    await prisma.company.updateMany({
      where: { id: { not: id }, isDefault: true },
      data: { isDefault: false },
    });
  }

  return prisma.company.update({
    where: { id },
    data: {
      name: data.name,
      segment: data.segment || null,
      description: data.description,
      productsServices: data.productsServices,
      faq: data.faq || null,
      policies: data.policies || null,
      contactInfo: data.contactInfo || null,
      toneOfVoice: data.toneOfVoice || null,
      aiInstructions: data.aiInstructions || null,
      isDefault: data.isDefault,
    },
  });
}

export async function deleteCompanyEnsureFallback(
  id: string
): Promise<'deleted' | 'last_company' | 'not_found'> {
  const totalCompanies = await prisma.company.count();
  if (totalCompanies <= 1) return 'last_company';

  const companyToDelete = await prisma.company.findUnique({ where: { id } });
  if (!companyToDelete) return 'not_found';

  await prisma.company.delete({ where: { id } });

  if (companyToDelete.isDefault) {
    const remaining = await prisma.company.findFirst();
    if (remaining) {
      await prisma.company.update({
        where: { id: remaining.id },
        data: { isDefault: true },
      });
    }
  }

  return 'deleted';
}
