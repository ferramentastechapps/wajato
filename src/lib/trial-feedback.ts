import { evolutionApi } from './evolution';
import { logger } from './logger';
import { prisma } from './prisma';
import { buildTrialFeedbackMessage } from './trial-alerts-messages';
import { advanceContactCrmStage } from './crm-pipeline';
import {
  buildPhoneKeyCandidates,
  pickTrialFeedbackInstance,
} from './trial-feedback-instance';
import { queueTrialFeedbackJob } from './trial-feedback-queue';
import {
  TRIAL_FEEDBACK_LOOKBACK_MS,
  TRIAL_FEEDBACK_MIN_POST_EXPIRY_MS,
  getEarliestTrialFeedbackTimeMs,
  isWithinTrialFeedbackWindow,
} from './trial-feedback-schedule';

export { pickTrialFeedbackInstance };

const CONTACT_SELECT = {
  id: true,
  phone: true,
  name: true,
  companyId: true,
  optOut: true,
  preferredInstanceName: true,
} as const;

export interface TrialFeedbackEnqueueResult {
  enqueued: number;
  skipped: number;
}

export interface TrialFeedbackProcessResult {
  status: 'sent' | 'skipped' | 'outside_window';
  instanceName?: string;
  nextAllowedAtMs?: number;
}

interface BlockingSets {
  activePaidPhones: Set<string>;
  optedOutPhones: Set<string>;
  recentFeedbackPhones: Set<string>;
}

function hasAnyPhoneMatch(
  phoneSet: Set<string>,
  candidates: string[]
): boolean {
  return candidates.some((c) => phoneSet.has(c));
}

function addAllCandidates(targetSet: Set<string>, phone: string): void {
  for (const cand of buildPhoneKeyCandidates(phone)) {
    targetSet.add(cand);
  }
}

async function loadBlockingPhoneSets(
  allCandidates: string[],
  minFeedbackWindow: Date,
  now: Date
): Promise<BlockingSets> {
  const activePaidPhones = new Set<string>();
  const optedOutPhones = new Set<string>();
  const recentFeedbackPhones = new Set<string>();
  if (allCandidates.length === 0) {
    return { activePaidPhones, optedOutPhones, recentFeedbackPhones };
  }

  const [activeSubs, optedOutContacts, recentFeedbackSubs] = await Promise.all([
    prisma.subscription.findMany({
      where: {
        phone: { in: allCandidates },
        status: 'active',
        expiresAt: { gt: now },
      },
      select: { phone: true },
    }),
    prisma.contact.findMany({
      where: { phone: { in: allCandidates }, optOut: true },
      select: { phone: true },
    }),
    prisma.subscription.findMany({
      where: {
        phone: { in: allCandidates },
        feedbackSentAt: { gte: minFeedbackWindow },
      },
      select: { phone: true },
    }),
  ]);

  for (const s of activeSubs) addAllCandidates(activePaidPhones, s.phone);
  for (const c of optedOutContacts) addAllCandidates(optedOutPhones, c.phone);
  for (const f of recentFeedbackSubs) {
    addAllCandidates(recentFeedbackPhones, f.phone);
  }

  return { activePaidPhones, optedOutPhones, recentFeedbackPhones };
}

function extractEligibleEnqueueTarget(params: {
  rawPhone: string;
  optOut?: boolean | null;
  seenPhones: Set<string>;
  blockingSets: BlockingSets;
}): { phone: string } | null {
  const { rawPhone, optOut, seenPhones, blockingSets } = params;
  const phone = rawPhone.replace(/\D/g, '');
  const candidates = buildPhoneKeyCandidates(phone);
  if (
    !phone ||
    candidates.length === 0 ||
    hasAnyPhoneMatch(seenPhones, candidates)
  ) {
    return null;
  }
  addAllCandidates(seenPhones, phone);

  const isBlocked =
    Boolean(optOut) ||
    hasAnyPhoneMatch(blockingSets.optedOutPhones, candidates) ||
    hasAnyPhoneMatch(blockingSets.activePaidPhones, candidates) ||
    hasAnyPhoneMatch(blockingSets.recentFeedbackPhones, candidates);

  return isBlocked ? null : { phone };
}

/**
 * Busca testes encerrados que não converteram em assinatura e os coloca na fila
 * de feedback pós-teste (agendados para a janela 18h-20h BRT com espaçamento).
 */
export async function enqueuePendingTrialFeedbacks(
  now: Date = new Date()
): Promise<TrialFeedbackEnqueueResult> {
  const result: TrialFeedbackEnqueueResult = { enqueued: 0, skipped: 0 };

  try {
    const minExpiresAt = new Date(now.getTime() - TRIAL_FEEDBACK_LOOKBACK_MS);
    const maxExpiresAt = new Date(
      now.getTime() - TRIAL_FEEDBACK_MIN_POST_EXPIRY_MS
    );

    const rows = await prisma.subscription.findMany({
      where: {
        status: 'trial',
        feedbackSentAt: null,
        expiresAt: { gte: minExpiresAt, lte: maxExpiresAt },
      },
      orderBy: { expiresAt: 'desc' },
      include: { contact: { select: CONTACT_SELECT } },
    });

    if (rows.length === 0) return result;

    const allCandidates = Array.from(
      new Set(
        rows.flatMap((row) =>
          buildPhoneKeyCandidates(row.contact?.phone || row.phone)
        )
      )
    );
    const blockingSets = await loadBlockingPhoneSets(
      allCandidates,
      minExpiresAt,
      now
    );
    const seenPhones = new Set<string>();

    for (const row of rows) {
      const target = extractEligibleEnqueueTarget({
        rawPhone: row.contact?.phone || row.phone,
        optOut: row.contact?.optOut,
        seenPhones,
        blockingSets,
      });
      if (!target) {
        result.skipped++;
        continue;
      }
      const queued = await queueTrialFeedbackJob(
        { subscriptionId: row.id, phone: target.phone },
        now,
        row.expiresAt
      );
      if (queued.queued) result.enqueued++;
    }
  } catch (error: unknown) {
    logger.error(
      '[TrialFeedback] Erro ao enfileirar feedbacks pós-teste:',
      error instanceof Error ? error : { error: String(error) }
    );
  }

  return result;
}

async function hasConvertedOrBlockedBeforeSend(params: {
  phoneCandidates: string[];
  trialCreatedAt: Date;
  now: Date;
}): Promise<boolean> {
  const { phoneCandidates, trialCreatedAt, now } = params;
  if (phoneCandidates.length === 0) return true;

  const minFeedbackWindow = new Date(
    now.getTime() - TRIAL_FEEDBACK_LOOKBACK_MS
  );

  const [paidSub, optedOutContact, recentFeedback] = await Promise.all([
    prisma.subscription.findFirst({
      where: {
        phone: { in: phoneCandidates },
        status: 'active',
        OR: [
          { expiresAt: { gt: now } },
          { updatedAt: { gte: trialCreatedAt } },
        ],
      },
      select: { id: true },
    }),
    prisma.contact.findFirst({
      where: { phone: { in: phoneCandidates }, optOut: true },
      select: { id: true },
    }),
    prisma.subscription.findFirst({
      where: {
        phone: { in: phoneCandidates },
        feedbackSentAt: { gte: minFeedbackWindow },
      },
      select: { id: true },
    }),
  ]);

  return Boolean(paidSub || optedOutContact || recentFeedback);
}

async function sendClaimedTrialFeedback(params: {
  subId: string;
  username: string;
  phone: string;
  contactName?: string | null;
  instanceName: string;
  now: Date;
}): Promise<TrialFeedbackProcessResult> {
  const { subId, username, phone, contactName, instanceName, now } = params;
  const claimed = await prisma.subscription.updateMany({
    where: { id: subId, status: 'trial', feedbackSentAt: null },
    data: { feedbackSentAt: now },
  });
  if (claimed.count === 0) {
    return { status: 'skipped' };
  }

  try {
    await evolutionApi.sendTextMessage(
      instanceName,
      phone,
      buildTrialFeedbackMessage(contactName)
    );
    await advanceContactCrmStage({
      phone,
      targetRole: 'RECOVERY_REMARKETING',
    });
    logger.info('[TrialFeedback] Feedback pós-teste enviado', {
      subscriptionId: subId,
      username,
      phone,
      instanceName,
    });
    return { status: 'sent', instanceName };
  } catch (error: unknown) {
    await prisma.subscription
      .update({ where: { id: subId }, data: { feedbackSentAt: null } })
      .catch(() => {});
    throw error;
  }
}

function getEligibleTrialPhone(
  sub: {
    status: string;
    feedbackSentAt: Date | null;
    expiresAt: Date;
    phone: string;
    contact: { phone: string; optOut: boolean } | null;
  } | null,
  now: Date
): string | null {
  if (!sub || sub.status !== 'trial' || sub.feedbackSentAt !== null) {
    return null;
  }
  if (sub.expiresAt.getTime() > now.getTime() || sub.contact?.optOut) {
    return null;
  }
  const phone = (sub.contact?.phone || sub.phone).replace(/\D/g, '');
  return phone || null;
}

/**
 * Processa um único job de feedback pós-teste na fila:
 * - Garante execução apenas entre 18h e 20h BRT
 * - Revalida que o cliente não assinou e não fez opt-out
 * - Envia pelo chip que gerou o teste / conversou com o lead
 */
export async function processTrialFeedbackSubscription(
  subscriptionId: string,
  now: Date = new Date()
): Promise<TrialFeedbackProcessResult> {
  if (!isWithinTrialFeedbackWindow(now)) {
    return { status: 'outside_window' };
  }

  const sub = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    include: { contact: { select: CONTACT_SELECT } },
  });

  const phone = getEligibleTrialPhone(sub, now);
  if (!sub || !phone) {
    return { status: 'skipped' };
  }

  const earliestMs = getEarliestTrialFeedbackTimeMs(sub.expiresAt);
  if (now.getTime() < earliestMs) {
    return { status: 'outside_window', nextAllowedAtMs: earliestMs };
  }

  const phoneCandidates = buildPhoneKeyCandidates(phone);
  if (
    await hasConvertedOrBlockedBeforeSend({
      phoneCandidates,
      trialCreatedAt: sub.createdAt,
      now,
    })
  ) {
    return { status: 'skipped' };
  }

  const instanceName = await pickTrialFeedbackInstance({
    companyId: sub.contact?.companyId,
    phone,
    preferredInstanceName: sub.contact?.preferredInstanceName,
    trialInstanceName: sub.trialInstanceName,
  });

  if (!instanceName) {
    throw new Error(
      `[TrialFeedback] Nenhuma instância conectada para enviar feedback (${phone})`
    );
  }

  let contactName = sub.contact?.name ?? null;
  if (!contactName && phoneCandidates.length > 0) {
    const contactByPhone = await prisma.contact.findFirst({
      where: { phone: { in: phoneCandidates }, name: { not: null } },
      select: { name: true },
    });
    contactName = contactByPhone?.name ?? null;
  }

  return sendClaimedTrialFeedback({
    subId: sub.id,
    username: sub.username,
    phone,
    contactName,
    instanceName,
    now,
  });
}
