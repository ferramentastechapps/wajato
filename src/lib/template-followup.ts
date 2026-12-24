import { prisma } from './prisma';
import { evolutionApi } from './evolution';
import { logger } from './logger';
import { redisConnection } from './redis';
import { expandBrazilianPhoneVariants } from './chat-phone';
import { lidResolver } from './lid-resolver';
import { isPhoneChatbotPaused } from './chatbot-pause';
import {
  TRIAL_FEEDBACK_START_HOUR,
  getBrtHour,
  isWithinTrialFeedbackWindow,
} from './trial-feedback-schedule';
import { RECENT_TRIAL_LOOKBACK_MS } from './template-followup-intent';

export const TEMPLATE_FOLLOWUP_PRE_18H_MIN_DELAY_MS = 30 * 60 * 1000;
export const TEMPLATE_FOLLOWUP_IN_WINDOW_MIN_DELAY_MS = 60 * 60 * 1000;
const INBOUND_CACHE_TTL_SECONDS = 48 * 60 * 60;
const SENT_DEDUPE_TTL_SECONDS = 48 * 60 * 60;
const LAST_INBOUND_REDIS_PREFIX = 'wajato:tpl_followup_last_in:';
const SENT_DEDUPE_REDIS_PREFIX = 'wajato:tpl_followup_18h_sent:';

export const TEMPLATE_EVENING_FOLLOWUP_MESSAGE =
  'Oi! Tudo bem? 😊 Conseguiu baixar o Zuxo Player?\n\n' +
  'Sei que durante o dia a correria é grande e às vezes acabamos esquecendo! 😂\n\n' +
  'Quando conseguir instalar, me avise aqui que libero seu teste grátis! 📺';

export interface TemplateDownloadCheckJobData {
  phone: string;
  instanceName: string;
  templateSentAtMs: number;
  companyId?: string | null;
  contactName?: string | null;
  templateName?: string | null;
  source?: 'template' | 'ai_trial_pending';
}

export interface TemplateDownloadCheckResult {
  status: 'sent' | 'skipped' | 'outside_window' | 'retry_next_day';
  reason?: string;
}

export function buildTemplateDownloadCheckMessage(): string {
  return TEMPLATE_EVENING_FOLLOWUP_MESSAGE;
}

/**
 * Calcula o timestamp mínimo elegível para disparo pós-template:
 * - Enviado antes das 18h BRT: aguarda ao menos 30min e dispara na janela das 18h do mesmo dia.
 * - Enviado a partir das 18h BRT: aguarda ao menos 60min (se passar das 20h BRT, vai para 18h do dia seguinte).
 */
export function computeTemplateFollowupAnchorMs(
  templateSentAtMs: number,
  nowMs: number = Date.now()
): number {
  const sentHourBrt = getBrtHour(new Date(templateSentAtMs));
  const minDelayMs =
    sentHourBrt < TRIAL_FEEDBACK_START_HOUR
      ? TEMPLATE_FOLLOWUP_PRE_18H_MIN_DELAY_MS
      : TEMPLATE_FOLLOWUP_IN_WINDOW_MIN_DELAY_MS;
  return Math.max(nowMs, templateSentAtMs + minDelayMs);
}

export async function recordInboundForTemplateFollowup(
  rawPhone: string,
  atMs: number = Date.now()
): Promise<void> {
  const cleanPhone = rawPhone.replace(/\D/g, '');
  if (cleanPhone.length < 8) return;
  const variants = expandBrazilianPhoneVariants(cleanPhone);
  const targets = variants.length > 0 ? variants : [cleanPhone];
  try {
    await Promise.all(
      targets.map((v) =>
        redisConnection.set(
          `${LAST_INBOUND_REDIS_PREFIX}${v}`,
          String(atMs),
          'EX',
          INBOUND_CACHE_TTL_SECONDS
        )
      )
    );
  } catch {
    // Falha no Redis não interrompe fluxo principal
  }
}

async function hasRecentInboundInRedis(
  variants: string[],
  templateSentAtMs: number
): Promise<boolean> {
  try {
    for (const v of variants) {
      const raw = await redisConnection.get(`${LAST_INBOUND_REDIS_PREFIX}${v}`);
      if (!raw) continue;
      const inboundMs = Number(raw);
      if (Number.isFinite(inboundMs) && inboundMs > templateSentAtMs + 1000) {
        return true;
      }
    }
  } catch {
    // Ignora falha de leitura no Redis e segue para checagem no banco
  }
  return false;
}

async function loadContactInfo(variants: string[]) {
  const contacts = await prisma.contact.findMany({
    where: { phone: { in: variants } },
    select: {
      id: true,
      name: true,
      phone: true,
      optOut: true,
      companyId: true,
    },
  });
  const optOut = contacts.some((c) => Boolean(c.optOut));
  const preferred =
    contacts.find((c) => Boolean(c.name?.trim())) || contacts[0] || null;
  return { optOut, contact: preferred };
}

async function hasActivityAfterTemplate(params: {
  variants: string[];
  templateSentAtMs: number;
  source?: 'template' | 'ai_trial_pending';
}): Promise<string | null> {
  const { variants, templateSentAtMs, source } = params;
  const inboundCutoffDate = new Date(templateSentAtMs + 2000);
  const inboundCutoffEpoch = Math.floor(templateSentAtMs / 1000) + 1;
  const outboundCutoffDate = new Date(templateSentAtMs + 15_000);

  const lidJids = variants
    .map((v) => lidResolver.getLid(v))
    .filter((lid): lid is string => Boolean(lid));
  const remoteJids = [
    ...variants.map((v) => `${v}@s.whatsapp.net`),
    ...lidJids,
  ];

  const chatFilter = {
    OR: [{ phone: { in: variants } }, { remoteJid: { in: remoteJids } }],
  };

  const subscriptionOrFilters: Array<Record<string, unknown>> = [
    { createdAt: { gte: new Date(templateSentAtMs) } },
    {
      status: { in: ['trial', 'active'] },
      expiresAt: { gt: new Date() },
    },
  ];
  if (source === 'ai_trial_pending') {
    subscriptionOrFilters.push({
      status: 'trial',
      createdAt: {
        gte: new Date(templateSentAtMs - RECENT_TRIAL_LOOKBACK_MS),
      },
    });
  }

  const [inboundMsg, outboundAfter, chatbotLogAfter, activeOrNewSub] =
    await Promise.all([
      prisma.chatMessage.findFirst({
        where: {
          AND: [
            chatFilter,
            { fromMe: false },
            {
              OR: [
                { createdAt: { gt: inboundCutoffDate } },
                { timestamp: { gt: inboundCutoffEpoch } },
              ],
            },
          ],
        },
        select: { id: true },
      }),
      prisma.chatMessage.findFirst({
        where: {
          ...chatFilter,
          fromMe: true,
          createdAt: { gt: outboundCutoffDate },
        },
        select: { id: true },
      }),
      prisma.chatbotLog.findFirst({
        where: {
          phone: { in: variants },
          createdAt: { gt: inboundCutoffDate },
        },
        select: { id: true },
      }),
      prisma.subscription.findFirst({
        where: {
          phone: { in: variants },
          OR: subscriptionOrFilters,
        },
        select: { id: true },
      }),
    ]);

  if (inboundMsg) return 'client_replied_db';
  if (outboundAfter) return 'outbound_after_template';
  if (chatbotLogAfter) return 'chatbot_already_interacted';
  if (activeOrNewSub) return 'already_has_trial_or_sub';
  return null;
}

async function claimFollowupSendDedupe(
  cleanPhone: string,
  templateSentAtMs: number
): Promise<boolean> {
  const key = `${SENT_DEDUPE_REDIS_PREFIX}${cleanPhone}:${Math.floor(templateSentAtMs / 1000)}`;
  try {
    const claimed = await redisConnection.set(
      key,
      '1',
      'EX',
      SENT_DEDUPE_TTL_SECONDS,
      'NX'
    );
    return claimed === 'OK';
  } catch {
    return true;
  }
}

async function validateFollowupEligibility(params: {
  cleanPhone: string;
  targets: string[];
  data: TemplateDownloadCheckJobData;
}): Promise<
  { eligible: false; reason: string } | { eligible: true; targetPhone: string }
> {
  const { cleanPhone, targets, data } = params;
  if (await hasRecentInboundInRedis(targets, data.templateSentAtMs)) {
    return { eligible: false, reason: 'client_replied_redis' };
  }

  const { optOut, contact } = await loadContactInfo(targets);
  if (optOut) {
    return { eligible: false, reason: 'opt_out' };
  }
  if (await isPhoneChatbotPaused(cleanPhone)) {
    return { eligible: false, reason: 'chatbot_paused' };
  }

  const instance = await prisma.whatsAppInstance.findUnique({
    where: { name: data.instanceName },
    select: { status: true },
  });
  if (!instance || instance.status !== 'CONNECTED') {
    return { eligible: false, reason: 'instance_disconnected_retry_next_day' };
  }

  const blockingReason = await hasActivityAfterTemplate({
    variants: targets,
    templateSentAtMs: data.templateSentAtMs,
    source: data.source,
  });
  if (blockingReason) {
    return { eligible: false, reason: blockingReason };
  }

  return {
    eligible: true,
    targetPhone: contact?.phone || cleanPhone,
  };
}

/**
 * Executa o follow-up das 18h-20h BRT após o envio do template:
 * se o cliente não respondeu até lá e não houve atendimento manual/teste,
 * envia a mensagem perguntando se conseguiu baixar o Zuxo Player.
 */
export async function processTemplateDownloadCheck(
  data: TemplateDownloadCheckJobData,
  now: Date = new Date()
): Promise<TemplateDownloadCheckResult> {
  if (!isWithinTrialFeedbackWindow(now)) {
    return { status: 'outside_window', reason: 'outside_18h_window' };
  }

  const cleanPhone = data.phone.replace(/\D/g, '');
  if (cleanPhone.length < 8 || !data.instanceName) {
    return { status: 'skipped', reason: 'invalid_target' };
  }

  const variants = expandBrazilianPhoneVariants(cleanPhone);
  const targets = variants.length > 0 ? variants : [cleanPhone];
  const check = await validateFollowupEligibility({
    cleanPhone,
    targets,
    data,
  });
  if (!check.eligible) {
    if (check.reason === 'instance_disconnected_retry_next_day') {
      return { status: 'retry_next_day', reason: check.reason };
    }
    return { status: 'skipped', reason: check.reason };
  }

  if (!(await claimFollowupSendDedupe(cleanPhone, data.templateSentAtMs))) {
    return { status: 'skipped', reason: 'already_sent' };
  }

  const message = buildTemplateDownloadCheckMessage();
  await evolutionApi.sendTextMessage(
    data.instanceName,
    check.targetPhone,
    message
  );
  await prisma.chatbotLog.create({
    data: {
      phone: check.targetPhone,
      messageIn: '[Follow-up automático pós-template 18h]',
      messageOut: message,
      source: 'FOLLOWUP_18H',
    },
  });

  logger.info(
    '[TemplateFollowUp] ✅ Follow-up pós-template (18h) enviado por ausência de resposta',
    {
      phone: check.targetPhone,
      instanceName: data.instanceName,
      templateName: data.templateName || undefined,
    }
  );

  return { status: 'sent' };
}
