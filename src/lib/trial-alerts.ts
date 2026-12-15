import { prisma } from './prisma';
import { evolutionApi } from './evolution';
import { logger } from './logger';
import { sendSystemAlert } from './system-alert';
import { pickInstanceForContact } from './subscriptions-warnings';
import {
  buildTrialEndingSoonMessage,
  buildTrialExpiredMessage,
  isTrialReadyForEndingAlert,
  resolveTrialRenewalLink,
} from './trial-alerts-messages';

export {
  buildTrialEndingSoonMessage,
  buildTrialExpiredMessage,
  isTrialReadyForEndingAlert,
  resolveTrialRenewalLink,
};

const ONE_HOUR_MS = 60 * 60 * 1000;
const EXPIRED_LOOKBACK_MS = 2 * 60 * 60 * 1000;
const SEND_THROTTLE_MS = 1500;

interface TrialAlertRow {
  id: string;
  phone: string;
  username: string;
  expiresAt: Date;
  createdAt: Date;
  payUrl: string | null;
  contact: {
    phone: string;
    name: string | null;
    companyId: string | null;
    optOut: boolean;
  } | null;
}

export interface TrialAlertsResult {
  endingSoonSent: number;
  expiredSent: number;
  skipped: number;
  failed: number;
}

async function pickFallbackConnectedInstance(
  phone: string
): Promise<string | null> {
  const connected = await prisma.whatsAppInstance.findMany({
    where: { status: 'CONNECTED' },
    orderBy: [
      { isOfficial: 'desc' },
      { healthScore: 'desc' },
      { dailyMsgCount: 'asc' },
    ],
    select: { name: true },
  });
  if (connected.length === 0) return null;

  const lastChat = await prisma.chatMessage.findFirst({
    where: {
      instanceName: { in: connected.map((i) => i.name) },
      OR: [{ phone }, { remoteJid: `${phone}@s.whatsapp.net` }],
    },
    orderBy: { timestamp: 'desc' },
    select: { instanceName: true },
  });
  return lastChat?.instanceName || connected[0].name;
}

export async function pickTrialInstance(
  companyId: string | null | undefined,
  phone: string
): Promise<string | null> {
  if (companyId) {
    const companyInst = await pickInstanceForContact(companyId, phone);
    if (companyInst) return companyInst.name;
  }
  return pickFallbackConnectedInstance(phone);
}

async function loadActivePaidPhones(
  phones: string[],
  now: Date
): Promise<Set<string>> {
  const unique = Array.from(new Set(phones.filter(Boolean)));
  if (unique.length === 0) return new Set();
  const active = await prisma.subscription.findMany({
    where: {
      phone: { in: unique },
      status: 'active',
      expiresAt: { gt: now },
    },
    select: { phone: true },
  });
  return new Set(active.map((a) => a.phone));
}

async function claimTrialNoticeFlag(
  id: string,
  field: 'alertSentAt' | 'expiryNoticeSentAt',
  now: Date
): Promise<boolean> {
  const where =
    field === 'alertSentAt'
      ? { id, alertSentAt: null }
      : { id, expiryNoticeSentAt: null };
  const data =
    field === 'alertSentAt'
      ? { alertSentAt: now }
      : { expiryNoticeSentAt: now };
  const updated = await prisma.subscription.updateMany({ where, data });
  return updated.count > 0;
}

async function releaseTrialNoticeFlag(
  id: string,
  field: 'alertSentAt' | 'expiryNoticeSentAt'
): Promise<void> {
  const data =
    field === 'alertSentAt'
      ? { alertSentAt: null }
      : { expiryNoticeSentAt: null };
  await prisma.subscription.update({ where: { id }, data }).catch(() => {});
}

function getEligiblePhone(
  sub: TrialAlertRow,
  activePaidPhones: Set<string>
): string | null {
  const phone = (sub.contact?.phone || sub.phone).replace(/\D/g, '');
  if (!phone || sub.contact?.optOut || activePaidPhones.has(phone)) {
    return null;
  }
  return phone;
}

async function dispatchTrialAlertMessage(params: {
  sub: TrialAlertRow;
  field: 'alertSentAt' | 'expiryNoticeSentAt';
  message: string;
  now: Date;
  activePaidPhones: Set<string>;
}): Promise<'sent' | 'skipped' | 'failed'> {
  const { sub, field, message, now, activePaidPhones } = params;
  const phone = getEligiblePhone(sub, activePaidPhones);
  if (!phone) return 'skipped';

  const instanceName = await pickTrialInstance(sub.contact?.companyId, phone);
  if (!instanceName) {
    logger.warn('[TrialAlerts] Nenhuma instância conectada para envio', {
      subscriptionId: sub.id,
      phone,
    });
    return 'skipped';
  }

  if (!(await claimTrialNoticeFlag(sub.id, field, now))) return 'skipped';

  try {
    await evolutionApi.sendTextMessage(instanceName, phone, message);
    logger.info('[TrialAlerts] Alerta de teste enviado', {
      type: field === 'alertSentAt' ? 'ending_soon' : 'expired',
      username: sub.username,
      phone,
      instanceName,
    });
    return 'sent';
  } catch (error: unknown) {
    await releaseTrialNoticeFlag(sub.id, field);
    logger.error('[TrialAlerts] Falha ao enviar alerta de teste', {
      subscriptionId: sub.id,
      phone,
      field,
      error: error instanceof Error ? error.message : String(error),
    });
    return 'failed';
  }
}

async function processEndingSoonTrials(
  rows: TrialAlertRow[],
  now: Date,
  activePaidPhones: Set<string>,
  result: TrialAlertsResult
): Promise<void> {
  for (const sub of rows) {
    if (!isTrialReadyForEndingAlert(sub.createdAt, sub.expiresAt, now)) {
      continue;
    }
    const message = buildTrialEndingSoonMessage({
      contactName: sub.contact?.name,
      remainingMs: sub.expiresAt.getTime() - now.getTime(),
    });
    const status = await dispatchTrialAlertMessage({
      sub,
      field: 'alertSentAt',
      message,
      now,
      activePaidPhones,
    });
    if (status === 'sent') {
      result.endingSoonSent++;
      await new Promise((r) => setTimeout(r, SEND_THROTTLE_MS));
    } else {
      result[status]++;
    }
  }
}

async function processExpiredTrials(
  rows: TrialAlertRow[],
  now: Date,
  activePaidPhones: Set<string>,
  result: TrialAlertsResult
): Promise<void> {
  for (const sub of rows) {
    const message = buildTrialExpiredMessage({
      contactName: sub.contact?.name,
      renewalLink: resolveTrialRenewalLink(sub.payUrl),
    });
    const status = await dispatchTrialAlertMessage({
      sub,
      field: 'expiryNoticeSentAt',
      message,
      now,
      activePaidPhones,
    });
    if (status === 'sent') {
      result.expiredSent++;
      await new Promise((r) => setTimeout(r, SEND_THROTTLE_MS));
    } else {
      result[status]++;
    }
  }
}

async function notifyOwnerSummary(result: TrialAlertsResult): Promise<void> {
  if (result.endingSoonSent === 0 && result.expiredSent === 0) return;

  logger.info('[TrialAlerts] Alertas enviados', { ...result });
  const summary: string[] = [];
  if (result.endingSoonSent > 0) {
    summary.push(`${result.endingSoonSent} teste(s) acabando (aviso enviado)`);
  }
  if (result.expiredSent > 0) {
    summary.push(`${result.expiredSent} teste(s) encerrado(s) (link enviado)`);
  }
  await sendSystemAlert(
    `🔔 *Alertas de Testes CineON*\n\n${summary.join('\n')}`
  );
}

/**
 * Envia mensagens automáticas para leads em teste:
 * 1) Quando o teste está acabando (~1h antes), pergunta se gostou.
 * 2) Quando o teste encerra, avisa e envia o link de renovação da assinatura.
 */
export async function runTrialExpiryAlerts(
  now = new Date()
): Promise<TrialAlertsResult> {
  const result: TrialAlertsResult = {
    endingSoonSent: 0,
    expiredSent: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    const contactSelect = {
      select: { phone: true, name: true, companyId: true, optOut: true },
    };
    const [expiringSoon, justExpired] = await Promise.all([
      prisma.subscription.findMany({
        where: {
          status: 'trial',
          alertSentAt: null,
          expiresAt: { gt: now, lte: new Date(now.getTime() + ONE_HOUR_MS) },
        },
        include: { contact: contactSelect },
      }),
      prisma.subscription.findMany({
        where: {
          status: 'trial',
          expiryNoticeSentAt: null,
          expiresAt: {
            gte: new Date(now.getTime() - EXPIRED_LOOKBACK_MS),
            lte: now,
          },
        },
        include: { contact: contactSelect },
      }),
    ]);

    if (expiringSoon.length === 0 && justExpired.length === 0) return result;

    const candidatePhones = [...expiringSoon, ...justExpired].map((s) =>
      (s.contact?.phone || s.phone).replace(/\D/g, '')
    );
    const activePaidPhones = await loadActivePaidPhones(candidatePhones, now);

    await processEndingSoonTrials(expiringSoon, now, activePaidPhones, result);
    await processExpiredTrials(justExpired, now, activePaidPhones, result);
    await notifyOwnerSummary(result);
  } catch (error: unknown) {
    logger.error(
      '[TrialAlerts] Erro ao processar alertas de teste:',
      error instanceof Error ? error : { error: String(error) }
    );
  }

  return result;
}
