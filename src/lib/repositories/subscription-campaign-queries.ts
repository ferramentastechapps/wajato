import { prisma } from '@/lib/prisma';
import {
  SUBSCRIPTION_CONTACT_INCLUDE,
  getPhoneCandidates,
} from '@/lib/repositories/subscription-repository';

export interface CampaignOriginInfo {
  campaignId: string;
  campaignName: string;
  sentAt: string | null;
  repliedAt: string | null;
}

function buildContactLookupMap(
  contacts: Array<{
    id: string;
    name: string | null;
    phone: string;
    companyId: string | null;
    optOut: boolean;
    preferredInstanceName: string | null;
  }>
) {
  const byPhone = new Map<string, (typeof contacts)[number]>();
  for (const c of contacts) {
    for (const cand of getPhoneCandidates(c.phone)) {
      if (!byPhone.has(cand)) byPhone.set(cand, c);
    }
  }
  return byPhone;
}

async function loadCampaignOriginsByContactId(
  contactIds: string[]
): Promise<Map<string, CampaignOriginInfo>> {
  const map = new Map<string, CampaignOriginInfo>();
  if (contactIds.length === 0) return map;

  const logs = await prisma.messageLog.findMany({
    where: {
      contactId: { in: contactIds },
      sentAt: { not: null },
    },
    orderBy: [{ repliedAt: 'desc' }, { sentAt: 'desc' }],
    select: {
      contactId: true,
      sentAt: true,
      repliedAt: true,
      hookRepliedAt: true,
      campaign: { select: { id: true, name: true } },
    },
  });

  for (const log of logs) {
    const replyDate = log.repliedAt ?? log.hookRepliedAt;
    const prev = map.get(log.contactId);
    if (!prev || (!prev.repliedAt && replyDate)) {
      map.set(log.contactId, {
        campaignId: log.campaign.id,
        campaignName: log.campaign.name,
        sentAt: log.sentAt ? log.sentAt.toISOString() : null,
        repliedAt: replyDate ? replyDate.toISOString() : null,
      });
    }
  }
  return map;
}

export async function listSubscriptionsWithOrigin() {
  const rows = await prisma.subscription.findMany({
    orderBy: { expiresAt: 'asc' },
    include: SUBSCRIPTION_CONTACT_INCLUDE,
  });

  const allCandidates = Array.from(
    new Set(rows.flatMap((r) => getPhoneCandidates(r.phone)))
  );
  const matchedContacts = allCandidates.length
    ? await prisma.contact.findMany({
        where: { phone: { in: allCandidates } },
        select: {
          id: true,
          name: true,
          phone: true,
          companyId: true,
          optOut: true,
          preferredInstanceName: true,
        },
      })
    : [];
  const contactByPhone = buildContactLookupMap(matchedContacts);

  const resolvedContacts = rows.map(
    (r) => r.contact ?? contactByPhone.get(r.phone.replace(/\D/g, '')) ?? null
  );
  const contactIds = Array.from(
    new Set(
      resolvedContacts
        .map((c) => c?.id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const originByContact = await loadCampaignOriginsByContactId(contactIds);

  return rows.map((row, i) => {
    const contact = resolvedContacts[i];
    const campaignOrigin = contact
      ? (originByContact.get(contact.id) ?? null)
      : null;
    return {
      ...row,
      contact,
      campaignOrigin,
    };
  });
}

export async function listCampaignLeadsWithoutActiveSub(
  activePhoneCandidates: Set<string>
) {
  const logs = await prisma.messageLog.findMany({
    where: {
      OR: [{ repliedAt: { not: null } }, { hookRepliedAt: { not: null } }],
    },
    orderBy: { updatedAt: 'desc' },
    take: 200,
    select: {
      id: true,
      contactId: true,
      sentAt: true,
      repliedAt: true,
      hookRepliedAt: true,
      campaign: { select: { id: true, name: true } },
      contact: {
        select: {
          id: true,
          name: true,
          phone: true,
          notes: true,
          tags: true,
          stage: { select: { id: true, name: true, color: true } },
          subscriptions: {
            orderBy: { createdAt: 'desc' },
            take: 3,
            select: {
              id: true,
              status: true,
              panel: true,
              username: true,
              planName: true,
              connections: true,
              expiresAt: true,
              payUrl: true,
            },
          },
        },
      },
    },
  });

  const seenContacts = new Set<string>();
  const leads = [];

  for (const log of logs) {
    if (seenContacts.has(log.contactId)) continue;
    seenContacts.add(log.contactId);

    const nowMs = Date.now();
    const hasActiveSub =
      log.contact.subscriptions.some(
        (s) => s.status === 'active' && new Date(s.expiresAt).getTime() > nowMs
      ) ||
      getPhoneCandidates(log.contact.phone).some((p) =>
        activePhoneCandidates.has(p)
      );
    if (hasActiveSub) continue;

    const repliedAt = log.repliedAt ?? log.hookRepliedAt;
    leads.push({
      contactId: log.contact.id,
      name: log.contact.name,
      phone: log.contact.phone,
      notes: log.contact.notes,
      tags: log.contact.tags,
      stage: log.contact.stage,
      campaignId: log.campaign.id,
      campaignName: log.campaign.name,
      sentAt: log.sentAt ? log.sentAt.toISOString() : null,
      repliedAt: repliedAt ? repliedAt.toISOString() : null,
      latestSubscription: log.contact.subscriptions[0] ?? null,
    });
  }

  return leads;
}
