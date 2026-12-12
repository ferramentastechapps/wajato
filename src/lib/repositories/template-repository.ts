import { prisma } from '@/lib/prisma';

export async function listTemplates() {
  return prisma.template.findMany({
    orderBy: { createdAt: 'desc' },
  });
}

export async function upsertTemplateRecord(input: {
  id?: string | null;
  name: string;
  body: string;
  bodyVariants?: string[];
  bodyVariantsMedia?: Array<{ text: string; imageUrl?: string | null }>;
  imageUrl?: string | null;
  enableHook?: boolean;
  hookMessage?: string | null;
  hookVariants?: string[];
  hookMode?: string;
  hookDelay?: number;
}) {
  const payload = {
    name: input.name,
    body: input.body,
    bodyVariants: input.bodyVariants || [],
    bodyVariantsMedia: input.bodyVariantsMedia || [],
    imageUrl: input.imageUrl || null,
    enableHook: input.enableHook ?? false,
    hookMessage: input.hookMessage || null,
    hookVariants: input.hookVariants || [],
    hookMode: input.hookMode || 'ON_REPLY',
    hookDelay: input.hookDelay || 15,
  };

  if (input.id) {
    return prisma.template.update({
      where: { id: input.id },
      data: payload,
    });
  }

  return prisma.template.create({ data: payload });
}

export async function deleteTemplateRecord(id: string) {
  return prisma.template.delete({ where: { id } });
}
