import { prisma } from '@/lib/prisma';
import { getPhoneCandidates } from './repositories/subscription-repository';
import { getEffectiveSubscriptionStatus } from './subscriptions-expiry';

export interface CrmSubscriptionSummary {
  id: string;
  status: string;
  panel: string;
  username: string;
  planName: string | null;
  expiresAt: string;
  payUrl: string | null;
  expiryNoticeSentAt: string | null;
  feedbackSentAt: string | null;
}

export interface CrmContactSummary {
  campaignStatus: 'NONE' | 'SENT' | 'DELIVERED' | 'READ' | 'REPLIED';
  lastCampaignName: string | null;
  lastSentAt: string | null;
  lastRepliedAt: string | null;
  lastInboundText: string | null;
  lastInboundAt: string | null;
  subscription: CrmSubscriptionSummary | null;
}

export interface BaseCrmContact {
  id: string;
  name: string | null;
  phone: string;
  tags: string[];
  value: number | null;
  notes: string | null;
  optOut: boolean;
  preferredInstanceName: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  group: { id: string; name: string } | null;
  company: { id: string; name: string } | null;
}

export type EnrichedCrmContact<T extends BaseCrmContact = BaseCrmContact> =
  T & {
    crmSummary: CrmContactSummary;
  };

type LogRow = {
  contactId: string;
  status: string;
  hookStatus: string | null;
  sentAt: Date | null;
  repliedAt: Date | null;
  hookRepliedAt: Date | null;
  campaign: { name: string } | null;
};

type SubRow = {
  id: string;
  contactId: string | null;
  phone: string;
  status: string;
  panel: string;
  username: string;
  planName: string | null;
  expiresAt: Date;
  payUrl: string | null;
  expiryNoticeSentAt: Date | null;
  feedbackSentAt: Date | null;
};

function deriveCampaignStatus(
  log: LogRow | undefined,
  hasInbound: boolean
): CrmContactSummary['campaignStatus'] {
  if (!log) return hasInbound ? 'REPLIED' : 'NONE';
  if (log.repliedAt || log.hookRepliedAt || log.hookStatus === 'REPLIED') {
    return 'REPLIED';
  }
  if (log.status === 'READ') return 'READ';
  if (log.status === 'DELIVERED') return 'DELIVERED';
  if (log.status === 'SENT' || log.hookStatus === 'SENT') return 'SENT';
  return hasInbound ? 'REPLIED' : 'NONE';
}

function pickBestSubscription(subs: SubRow[]): CrmSubscriptionSummary | null {
  if (subs.length === 0) return null;
  const nowMs = Date.now();
  const active = subs.find(
    (s) => s.status === 'active' && s.expiresAt.getTime() > nowMs
  );
  const chosen = active ?? subs[0];
  return {
    id: chosen.id,
    status: getEffectiveSubscriptionStatus(
      chosen.status,
      chosen.expiresAt,
      nowMs
    ),
    panel: chosen.panel,
    username: chosen.username,
    planName: chosen.planName,
    expiresAt: chosen.expiresAt.toISOString(),
    payUrl: chosen.payUrl,
    expiryNoticeSentAt: chosen.expiryNoticeSentAt?.toISOString() ?? null,
    feedbackSentAt: chosen.feedbackSentAt?.toISOString() ?? null,
  };
}

export async function enrichCrmContacts<T extends BaseCrmContact>(
  contacts: T[]
): Promise<Array<EnrichedCrmContact<T>>> {
  if (contacts.length === 0) return [];

  const contactIds = contacts.map((c) => c.id);
  const allPhones = Array.from(
    new Set(contacts.flatMap((c) => getPhoneCandidates(c.phone)))
  );

  const [logs, subs, inboundMsgs] = await Promise.all([
    prisma.messageLog.findMany({
      where: {
        contactId: { in: contactIds },
        OR: [
          { status: { in: ['SENT', 'DELIVERED', 'READ'] } },
          { hookStatus: { in: ['SENT', 'REPLIED'] } },
          { repliedAt: { not: null } },
          { hookRepliedAt: { not: null } },
        ],
      },
      orderBy: { updatedAt: 'desc' },
      select: {
        contactId: true,
        status: true,
        hookStatus: true,
        sentAt: true,
        repliedAt: true,
        hookRepliedAt: true,
        campaign: { select: { name: true } },
      },
    }),
    prisma.subscription.findMany({
      where: {
        OR: [{ contactId: { in: contactIds } }, { phone: { in: allPhones } }],
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        contactId: true,
        phone: true,
        status: true,
        panel: true,
        username: true,
        planName: true,
        expiresAt: true,
        payUrl: true,
        expiryNoticeSentAt: true,
        feedbackSentAt: true,
      },
    }),
    prisma.chatMessage.findMany({
      where: { fromMe: false, phone: { in: allPhones } },
      orderBy: { timestamp: 'desc' },
      distinct: ['phone'],
      select: { phone: true, body: true, timestamp: true },
    }),
  ]);

  const logByContact = new Map<string, LogRow>();
  for (const log of logs) {
    if (!logByContact.has(log.contactId)) {
      logByContact.set(log.contactId, log);
    }
  }

  const subsByContact = new Map<string, SubRow[]>();
  const subsByPhone = new Map<string, SubRow[]>();
  for (const sub of subs) {
    if (sub.contactId) {
      const list = subsByContact.get(sub.contactId) ?? [];
      list.push(sub);
      subsByContact.set(sub.contactId, list);
    }
    for (const p of getPhoneCandidates(sub.phone)) {
      const list = subsByPhone.get(p) ?? [];
      list.push(sub);
      subsByPhone.set(p, list);
    }
  }

  const inboundByPhone = new Map<string, { body: string; timestamp: number }>();
  for (const msg of inboundMsgs) {
    if (!msg.phone) continue;
    for (const p of getPhoneCandidates(msg.phone)) {
      const existing = inboundByPhone.get(p);
      if (!existing || msg.timestamp > existing.timestamp) {
        inboundByPhone.set(p, { body: msg.body, timestamp: msg.timestamp });
      }
    }
  }

  return contacts.map((contact) => {
    const cands = getPhoneCandidates(contact.phone);
    const log = logByContact.get(contact.id);
    const inbound = cands
      .map((p) => inboundByPhone.get(p))
      .find((m) => Boolean(m));
    const contactSubs = [
      ...(subsByContact.get(contact.id) ?? []),
      ...cands.flatMap((p) => subsByPhone.get(p) ?? []),
    ];
    const replyDate = log?.repliedAt ?? log?.hookRepliedAt ?? null;

    return {
      ...contact,
      crmSummary: {
        campaignStatus: deriveCampaignStatus(log, Boolean(inbound)),
        lastCampaignName: log?.campaign?.name ?? null,
        lastSentAt: log?.sentAt?.toISOString() ?? null,
        lastRepliedAt: replyDate?.toISOString() ?? null,
        lastInboundText: inbound?.body ?? null,
        lastInboundAt: inbound
          ? new Date(inbound.timestamp * 1000).toISOString()
          : null,
        subscription: pickBestSubscription(contactSubs),
      },
    };
  });
}
