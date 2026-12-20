import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { getPhoneCandidates } from './repositories/subscription-repository';

export type SegmentFunnelPreset =
  | 'ALL'
  | 'TRIAL_EXPIRED'
  | 'TRIAL_ACTIVE'
  | 'REPLIED_NO_TRIAL'
  | 'SENT_NO_REPLY'
  | 'RECOVERY';

export interface SegmentFilters {
  groupId?: string | null;
  tags?: string[];
  excludedTags?: string[];
  engagement?: 'ALL' | 'READ' | 'DELIVERED' | 'UNENGAGED';
  stageIds?: string[];
  funnelPreset?: SegmentFunnelPreset;
  excludeActiveSubscribers?: boolean;
  excludeOptOut?: boolean;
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

function matchesEngagement(
  logs: Array<{ status: string }>,
  engagement: NonNullable<SegmentFilters['engagement']>
): boolean {
  if (engagement === 'ALL') return true;
  if (engagement === 'READ') return logs.some((l) => l.status === 'READ');
  if (engagement === 'DELIVERED') {
    return logs.some((l) => l.status === 'DELIVERED' || l.status === 'READ');
  }
  return (
    logs.length === 0 ||
    !logs.some((l) => l.status === 'DELIVERED' || l.status === 'READ')
  );
}

async function applyFunnelFilters(
  contacts: SegmentContactRow[],
  filters: SegmentFilters
): Promise<SegmentContactRow[]> {
  const preset = filters.funnelPreset ?? 'ALL';
  const needSubs =
    Boolean(filters.excludeActiveSubscribers) || preset !== 'ALL';
  if (!needSubs || contacts.length === 0) return contacts;

  const contactIds = contacts.map((c) => c.id);
  const allPhones = Array.from(
    new Set(contacts.flatMap((c) => getPhoneCandidates(c.phone)))
  );
  const now = new Date();

  const [subs, msgLogs, chatMsgs] = await Promise.all([
    prisma.subscription.findMany({
      where: {
        OR: [{ contactId: { in: contactIds } }, { phone: { in: allPhones } }],
      },
      orderBy: { createdAt: 'desc' },
      select: {
        contactId: true,
        phone: true,
        status: true,
        expiresAt: true,
      },
    }),
    preset === 'REPLIED_NO_TRIAL' || preset === 'SENT_NO_REPLY'
      ? prisma.messageLog.findMany({
          where: { contactId: { in: contactIds } },
          select: {
            contactId: true,
            status: true,
            hookStatus: true,
            repliedAt: true,
            hookRepliedAt: true,
          },
        })
      : Promise.resolve([]),
    preset === 'REPLIED_NO_TRIAL' || preset === 'SENT_NO_REPLY'
      ? prisma.chatMessage.findMany({
          where: { fromMe: false, phone: { in: allPhones } },
          select: { phone: true },
        })
      : Promise.resolve([]),
  ]);

  const activePhones = new Set<string>();
  const activeContactIds = new Set<string>();
  const trialExpiredIds = new Set<string>();
  const trialExpiredPhones = new Set<string>();
  const trialActiveIds = new Set<string>();
  const trialActivePhones = new Set<string>();
  const anySubIds = new Set<string>();
  const anySubPhones = new Set<string>();

  for (const s of subs) {
    if (s.contactId) anySubIds.add(s.contactId);
    for (const p of getPhoneCandidates(s.phone)) anySubPhones.add(p);

    if (s.status === 'active' && s.expiresAt.getTime() > now.getTime()) {
      if (s.contactId) activeContactIds.add(s.contactId);
      for (const p of getPhoneCandidates(s.phone)) activePhones.add(p);
    } else if (
      s.status === 'expired' ||
      s.expiresAt.getTime() <= now.getTime()
    ) {
      if (s.contactId) trialExpiredIds.add(s.contactId);
      for (const p of getPhoneCandidates(s.phone)) trialExpiredPhones.add(p);
    } else if (s.status === 'trial') {
      if (s.contactId) trialActiveIds.add(s.contactId);
      for (const p of getPhoneCandidates(s.phone)) trialActivePhones.add(p);
    }
  }

  const repliedIds = new Set<string>();
  const sentIds = new Set<string>();
  for (const l of msgLogs) {
    if (
      ['SENT', 'DELIVERED', 'READ'].includes(l.status) ||
      l.hookStatus === 'SENT' ||
      l.hookStatus === 'REPLIED'
    ) {
      sentIds.add(l.contactId);
    }
    if (l.repliedAt || l.hookRepliedAt || l.hookStatus === 'REPLIED') {
      repliedIds.add(l.contactId);
    }
  }
  const inboundPhones = new Set<string>();
  for (const m of chatMsgs) {
    if (m.phone) {
      for (const p of getPhoneCandidates(m.phone)) inboundPhones.add(p);
    }
  }

  return contacts.filter((c) => {
    const cands = getPhoneCandidates(c.phone);
    const isActive =
      activeContactIds.has(c.id) || cands.some((p) => activePhones.has(p));
    if (filters.excludeActiveSubscribers && isActive) return false;

    if (preset === 'ALL') return true;
    if (preset === 'TRIAL_EXPIRED' || preset === 'RECOVERY') {
      if (isActive) return false;
      return (
        trialExpiredIds.has(c.id) ||
        cands.some((p) => trialExpiredPhones.has(p))
      );
    }
    if (preset === 'TRIAL_ACTIVE') {
      if (isActive) return false;
      return (
        trialActiveIds.has(c.id) || cands.some((p) => trialActivePhones.has(p))
      );
    }
    const hasAnySub =
      anySubIds.has(c.id) || cands.some((p) => anySubPhones.has(p));
    const hasReplied =
      repliedIds.has(c.id) || cands.some((p) => inboundPhones.has(p));
    if (preset === 'REPLIED_NO_TRIAL') {
      return !hasAnySub && hasReplied;
    }
    if (preset === 'SENT_NO_REPLY') {
      return !hasAnySub && sentIds.has(c.id) && !hasReplied;
    }
    return true;
  });
}

/**
 * Resolve contatos dinamicamente com base nas regras do segmento.
 */
export async function resolveContactsForSegment(
  filters: SegmentFilters
): Promise<SegmentContactRow[]> {
  const {
    groupId,
    tags = [],
    excludedTags = [],
    engagement = 'ALL',
    stageIds = [],
    excludeOptOut = false,
  } = filters;

  const whereClause: Prisma.ContactWhereInput = {};

  if (groupId) whereClause.groupId = groupId;
  if (stageIds.length > 0) whereClause.stageId = { in: stageIds };
  if (excludeOptOut) whereClause.optOut = false;
  if (tags.length > 0) whereClause.tags = { hasSome: tags };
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
    contacts = contacts.filter((c) => matchesEngagement(c.logs, engagement));
  }

  return applyFunnelFilters(contacts, filters);
}
