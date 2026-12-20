import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { logger } from './logger';
import {
  expireOverdueSubscriptions,
  getPhoneCandidates,
} from './repositories/subscription-repository';
import {
  type FunnelRole,
  classifyContactFunnelRole,
  inferFunnelRoleFromStageName,
  shouldAdvanceStage,
} from './crm-pipeline-rules';
import { advanceContactCrmStage, resolveStageByRoleMap } from './crm-pipeline';

export interface SyncStats {
  checked: number;
  updated: number;
  byRole: Record<FunnelRole, number>;
}

async function loadSyncSignalsMaps(
  contacts: Array<{ id: string; phone: string }>
) {
  const contactIds = contacts.map((c) => c.id);
  const allPhones = Array.from(
    new Set(contacts.flatMap((c) => getPhoneCandidates(c.phone)))
  );

  const [subs, msgLogs, chatMsgs, chatbotLogs] = await Promise.all([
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
        expiryNoticeSentAt: true,
        feedbackSentAt: true,
      },
    }),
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
      select: {
        contactId: true,
        status: true,
        hookStatus: true,
        repliedAt: true,
        hookRepliedAt: true,
      },
    }),
    prisma.chatMessage.findMany({
      where: { phone: { in: allPhones } },
      select: { phone: true, fromMe: true },
    }),
    prisma.chatbotLog.findMany({
      where: { phone: { in: allPhones } },
      select: { phone: true },
    }),
  ]);

  return { subs, msgLogs, chatMsgs, chatbotLogs };
}

function appendToMapList<T>(map: Map<string, T[]>, key: string, item: T) {
  const list = map.get(key) ?? [];
  list.push(item);
  map.set(key, list);
}

function buildLookupSetsForSync(
  signals: Awaited<ReturnType<typeof loadSyncSignalsMaps>>
) {
  const subsByContact = new Map<string, typeof signals.subs>();
  const subsByPhone = new Map<string, typeof signals.subs>();
  for (const s of signals.subs) {
    if (s.contactId) appendToMapList(subsByContact, s.contactId, s);
    for (const p of getPhoneCandidates(s.phone)) {
      appendToMapList(subsByPhone, p, s);
    }
  }

  const outboundContactIds = new Set<string>();
  const repliedContactIds = new Set<string>();
  for (const l of signals.msgLogs) {
    const isSent =
      ['SENT', 'DELIVERED', 'READ'].includes(l.status) ||
      l.hookStatus === 'SENT' ||
      l.hookStatus === 'REPLIED';
    if (isSent) outboundContactIds.add(l.contactId);
    if (l.repliedAt || l.hookRepliedAt || l.hookStatus === 'REPLIED') {
      repliedContactIds.add(l.contactId);
    }
  }

  const outboundPhones = new Set<string>();
  const repliedPhones = new Set<string>();
  for (const m of signals.chatMsgs) {
    if (!m.phone) continue;
    const target = m.fromMe ? outboundPhones : repliedPhones;
    for (const p of getPhoneCandidates(m.phone)) target.add(p);
  }
  for (const c of signals.chatbotLogs) {
    for (const p of getPhoneCandidates(c.phone)) repliedPhones.add(p);
  }

  return {
    subsByContact,
    subsByPhone,
    outboundContactIds,
    repliedContactIds,
    outboundPhones,
    repliedPhones,
  };
}

export async function syncCrmPipelineLeads(options?: {
  mode?: 'unassigned' | 'advance' | 'full';
  companyId?: string | null;
}): Promise<SyncStats> {
  const mode = options?.mode ?? 'advance';
  const roleMap = await resolveStageByRoleMap();
  const now = new Date();
  await expireOverdueSubscriptions(now);

  const where: Prisma.ContactWhereInput = {};
  if (options?.companyId) where.companyId = options.companyId;
  if (mode === 'unassigned') where.stageId = null;

  const contacts = await prisma.contact.findMany({
    where,
    select: {
      id: true,
      phone: true,
      tags: true,
      notes: true,
      optOut: true,
      updatedAt: true,
      stageId: true,
      stage: { select: { name: true } },
    },
  });

  const stats: SyncStats = {
    checked: contacts.length,
    updated: 0,
    byRole: {
      NEW_LEAD: 0,
      MESSAGE_SENT: 0,
      REPLIED: 0,
      TRIAL_GENERATED: 0,
      RECOVERY_REMARKETING: 0,
      SIGNED_UP: 0,
      LOST: 0,
    },
  };
  if (contacts.length === 0) return stats;

  const sets = buildLookupSetsForSync(await loadSyncSignalsMaps(contacts));
  const updatesByStage = new Map<string, string[]>();

  for (const contact of contacts) {
    const cands = getPhoneCandidates(contact.phone);
    const contactSubs = [
      ...(sets.subsByContact.get(contact.id) ?? []),
      ...cands.flatMap((p) => sets.subsByPhone.get(p) ?? []),
    ];
    const hasInbound =
      sets.repliedContactIds.has(contact.id) ||
      cands.some((p) => sets.repliedPhones.has(p));
    const hasOutbound =
      sets.outboundContactIds.has(contact.id) ||
      cands.some((p) => sets.outboundPhones.has(p));

    const targetRole = classifyContactFunnelRole({
      optOut: contact.optOut,
      tags: contact.tags,
      notes: contact.notes,
      updatedAt: contact.updatedAt,
      subscriptions: contactSubs,
      hasInboundReply: hasInbound,
      hasOutboundMessage: hasOutbound,
      now,
    });
    stats.byRole[targetRole]++;

    const targetStageId = roleMap.get(targetRole);
    if (!targetStageId || contact.stageId === targetStageId) continue;

    if (mode === 'advance' && contact.stageId) {
      const currentRole = contact.stage?.name
        ? inferFunnelRoleFromStageName(contact.stage.name)
        : null;
      if (!shouldAdvanceStage(currentRole, targetRole)) continue;
    }

    appendToMapList(updatesByStage, targetStageId, contact.id);
  }

  for (const [stageId, ids] of updatesByStage.entries()) {
    await prisma.contact.updateMany({
      where: { id: { in: ids } },
      data: { stageId },
    });
    stats.updated += ids.length;
  }

  return stats;
}

/**
 * Move leads com teste vencido (sem assinatura ativa) para "Recuperação / Remarketing".
 */
export async function syncExpiredTrialsToRecovery(
  now: Date = new Date()
): Promise<number> {
  try {
    const expiredTrials = await prisma.subscription.findMany({
      where: {
        status: { in: ['trial', 'expired'] },
        expiresAt: { lte: now },
      },
      orderBy: { expiresAt: 'desc' },
      take: 250,
      select: { phone: true, contactId: true },
    });
    if (expiredTrials.length === 0) return 0;

    const allPhones = Array.from(
      new Set(expiredTrials.flatMap((t) => getPhoneCandidates(t.phone)))
    );
    const activeSubs = allPhones.length
      ? await prisma.subscription.findMany({
          where: {
            phone: { in: allPhones },
            status: 'active',
            expiresAt: { gt: now },
          },
          select: { phone: true },
        })
      : [];
    const activePhones = new Set(
      activeSubs.flatMap((a) => getPhoneCandidates(a.phone))
    );

    let moved = 0;
    const seen = new Set<string>();
    for (const trial of expiredTrials) {
      const cands = getPhoneCandidates(trial.phone);
      const key = trial.contactId || cands[0] || trial.phone;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      if (cands.some((p) => activePhones.has(p))) continue;

      const didMove = await advanceContactCrmStage({
        contactId: trial.contactId ?? undefined,
        phone: trial.phone,
        targetRole: 'RECOVERY_REMARKETING',
      });
      if (didMove) moved++;
    }
    return moved;
  } catch (err: unknown) {
    logger.warn('[CRM Pipeline] Erro ao sincronizar testes vencidos', {
      error: err instanceof Error ? err.message : String(err),
    });
    return 0;
  }
}
