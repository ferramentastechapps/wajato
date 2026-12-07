import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export interface SegmentFilters {
  groupId?: string | null;
  tags?: string[];
  excludedTags?: string[];
  engagement?: 'ALL' | 'READ' | 'DELIVERED' | 'UNENGAGED';
}

export type SegmentContactRow = Prisma.ContactGetPayload<{
  include: {
    logs: {
      select: {
        status: true;
      };
    };
  };
}>;

/**
 * Resolve contatos dinamicamente com base nas regras do segmento.
 */
export async function resolveContactsForSegment(
  filters: SegmentFilters
): Promise<SegmentContactRow[]> {
  const { groupId, tags = [], excludedTags = [], engagement = 'ALL' } = filters;

  const whereClause: Prisma.ContactWhereInput = {};

  if (groupId) {
    whereClause.groupId = groupId;
  }

  if (tags.length > 0) {
    whereClause.tags = { hasSome: tags };
  }

  if (excludedTags.length > 0) {
    whereClause.NOT = [{ tags: { hasSome: excludedTags } }];
  }

  let contacts = await prisma.contact.findMany({
    where: whereClause,
    include: {
      logs: {
        select: {
          status: true,
        },
      },
    },
  });

  if (engagement && engagement !== 'ALL') {
    contacts = contacts.filter((contact) => {
      const hasLogs = contact.logs.length > 0;

      if (engagement === 'READ') {
        return contact.logs.some((l) => l.status === 'READ');
      }

      if (engagement === 'DELIVERED') {
        return contact.logs.some(
          (l) => l.status === 'DELIVERED' || l.status === 'READ'
        );
      }

      if (engagement === 'UNENGAGED') {
        return (
          !hasLogs ||
          !contact.logs.some(
            (l) => l.status === 'DELIVERED' || l.status === 'READ'
          )
        );
      }

      return true;
    });
  }

  return contacts;
}
