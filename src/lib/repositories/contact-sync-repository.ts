import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export interface ImportedContactInfo {
  name: string | null;
  tags: string[];
}

export async function resolveOrCreateImportGroup(
  targetGroupId: string | undefined,
  createGroupName: string | undefined,
  instanceName: string
): Promise<string | null> {
  if (targetGroupId) {
    const existing = await prisma.contactGroup.findUnique({
      where: { id: targetGroupId },
    });
    return existing ? existing.id : null;
  }
  if (!createGroupName) return null;

  const group = await prisma.contactGroup.upsert({
    where: { name: createGroupName },
    update: {},
    create: {
      name: createGroupName,
      description: `Importado do WhatsApp via instância "${instanceName}"`,
    },
  });
  return group.id;
}

async function fillEmptyContactNames(
  phones: string[],
  contactMap: Map<string, ImportedContactInfo>
) {
  const emptyNameContacts = await prisma.contact.findMany({
    where: {
      phone: { in: phones },
      OR: [{ name: null }, { name: '' }],
    },
    select: { id: true, phone: true },
  });

  const updates = emptyNameContacts
    .map((c) => {
      const info = contactMap.get(c.phone);
      if (!info?.name) return null;
      return prisma.contact.update({
        where: { id: c.id },
        data: { name: info.name },
      });
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  if (updates.length > 0) {
    await Promise.all(updates);
  }
}

async function mergeImportedContactTags(
  existing: Array<{ phone: string; tags: string[] }>,
  contactMap: Map<string, ImportedContactInfo>
) {
  const updates = existing
    .map((c) => {
      const newTags = contactMap.get(c.phone)?.tags || [];
      if (newTags.length === 0) return null;
      const merged = Array.from(new Set([...(c.tags || []), ...newTags]));
      if (merged.length === (c.tags || []).length) return null;
      return prisma.contact.update({
        where: { phone: c.phone },
        data: { tags: merged },
      });
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  if (updates.length > 0) {
    await Promise.all(updates);
  }
}

export async function upsertImportedContactsBatch(
  finalGroupId: string,
  phonesArray: string[],
  contactMap: Map<string, ImportedContactInfo>
) {
  const existing = await prisma.contact.findMany({
    where: { phone: { in: phonesArray } },
    select: { phone: true, tags: true },
  });
  const existingPhones = new Set(existing.map((c) => c.phone));

  const toCreate = phonesArray
    .filter((p) => !existingPhones.has(p))
    .map((phone) => ({
      phone,
      name: contactMap.get(phone)?.name || null,
      groupId: finalGroupId,
      tags: contactMap.get(phone)?.tags || [],
    }));

  const created =
    toCreate.length > 0
      ? (
          await prisma.contact.createMany({
            data: toCreate,
            skipDuplicates: true,
          })
        ).count
      : 0;

  const toUpdate = phonesArray.filter((p) => existingPhones.has(p));
  let updated = 0;

  if (toUpdate.length > 0) {
    await fillEmptyContactNames(toUpdate, contactMap);
    const result = await prisma.contact.updateMany({
      where: { phone: { in: toUpdate } },
      data: { groupId: finalGroupId },
    });
    updated = result.count;
    await mergeImportedContactTags(existing, contactMap);
  }

  return { created, updated };
}

export async function findContactsForWhatsappValidation(
  where: Prisma.ContactWhereInput
) {
  return prisma.contact.findMany({
    where,
    select: {
      id: true,
      name: true,
      phone: true,
      tags: true,
      optOut: true,
    },
  });
}

export type ValidatableContact = Awaited<
  ReturnType<typeof findContactsForWhatsappValidation>
>[number];

export async function applyInvalidContactsAction(
  invalidIds: string[],
  contacts: ValidatableContact[],
  actionOnInvalid: string
) {
  if (invalidIds.length === 0) {
    return { updatedCount: 0, deletedCount: 0 };
  }

  if (actionOnInvalid === 'delete') {
    const delRes = await prisma.contact.deleteMany({
      where: { id: { in: invalidIds } },
    });
    return { updatedCount: 0, deletedCount: delRes.count };
  }

  const shouldTag =
    actionOnInvalid === 'tag' || actionOnInvalid === 'tag_and_optout';
  const shouldOptOut =
    actionOnInvalid === 'optout' || actionOnInvalid === 'tag_and_optout';

  let updatedCount = 0;
  for (const contactId of invalidIds) {
    const existing = contacts.find((c) => c.id === contactId);
    const currentTags = existing?.tags || [];
    const newTags = currentTags.includes('sem-whatsapp')
      ? currentTags
      : [...currentTags, 'sem-whatsapp'];

    await prisma.contact.update({
      where: { id: contactId },
      data: {
        tags: shouldTag ? newTags : currentTags,
        ...(shouldOptOut ? { optOut: true, optOutAt: new Date() } : {}),
      },
    });
    updatedCount++;
  }

  return { updatedCount, deletedCount: 0 };
}

export async function clearInvalidTagForValidContacts(
  validIds: string[],
  contacts: ValidatableContact[]
) {
  for (const contactId of validIds) {
    const existing = contacts.find((c) => c.id === contactId);
    if (existing?.tags?.includes('sem-whatsapp')) {
      const cleanedTags = existing.tags.filter((t) => t !== 'sem-whatsapp');
      await prisma.contact.update({
        where: { id: contactId },
        data: { tags: cleanedTags },
      });
    }
  }
}
