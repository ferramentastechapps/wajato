import { prisma } from './prisma';
import { evolutionApi } from './evolution';
import { logger } from './logger';
import { redisConnection } from './redis';
import { expandBrazilianPhoneVariants } from './chat-phone';
import { lidResolver } from './lid-resolver';
import { isPhoneChatbotPaused } from './chatbot-pause';
import { resolveChatbotConfig } from './chatbot/company-and-rules';
import { isWithinBusinessHours } from './warmup-schedule';

export const TEMPLATE_FOLLOWUP_DELAY_MS = 5 * 60 * 1000;
const LAST_INBOUND_REDIS_PREFIX = 'wajato:tpl_followup_last_in:';
const SENT_DEDUPE_REDIS_PREFIX = 'wajato:tpl_followup_sent:';

export interface TemplateDownloadCheckJobData {
  phone: string;
  instanceName: string;
  templateSentAtMs: number;
  companyId?: string | null;
  contactName?: string | null;
  templateName?: string | null;
}

export interface TemplateDownloadCheckResult {
  status: 'sent' | 'skipped';
  reason?: string;
}

function extractValidFirstName(name?: string | null): string {
  const trimmed = (name || '').trim();
  if (
    !trimmed ||
    trimmed.startsWith('+') ||
    /^\d+$/.test(trimmed) ||
    trimmed.toLowerCase() === 'cliente'
  ) {
    return '';
  }
  const firstWord = trimmed.split(/\s+/)[0] || '';
  return /\p{L}/u.test(firstWord) ? firstWord : '';
}

export function buildTemplateDownloadCheckMessage(
  contactName?: string | null
): string {
  const firstName = extractValidFirstName(contactName);
  const greeting = firstName ? `Oi, ${firstName}!` : 'Oi!';
  return (
    `${greeting} Conseguiu baixar o aplicativo? 😊\n\n` +
    'Se não tiver conseguido, me fala onde você tá tentando baixar (qual TV, celular ou aparelho) que eu te ajudo!'
  );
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
          2 * 60 * 60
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
}): Promise<string | null> {
  const { variants, templateSentAtMs } = params;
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

  const [inboundMsg, outboundAfter, chatbotLogAfter, activeOrNewSub] =
    await Promise.all([
      prisma.chatMessage.findFirst({
        where: {
          ...chatFilter,
          fromMe: false,
          OR: [
            { createdAt: { gt: inboundCutoffDate } },
            { timestamp: { gt: inboundCutoffEpoch } },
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
          OR: [
            { createdAt: { gte: new Date(templateSentAtMs) } },
            {
              status: { in: ['trial', 'active'] },
              expiresAt: { gt: new Date() },
            },
          ],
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
    const claimed = await redisConnection.set(key, '1', 'EX', 3600, 'NX');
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
  | { eligible: false; reason: string }
  | { eligible: true; targetPhone: string; contactName: string | null }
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

  const config = await resolveChatbotConfig(
    data.instanceName,
    contact?.companyId ?? data.companyId
  );
  if (!config.aiEnabled) {
    return { eligible: false, reason: 'ai_disabled' };
  }
  if (
    config.businessHoursOnly &&
    !isWithinBusinessHours(config.startHour, config.endHour)
  ) {
    return { eligible: false, reason: 'outside_business_hours' };
  }

  const instance = await prisma.whatsAppInstance.findUnique({
    where: { name: data.instanceName },
    select: { status: true },
  });
  if (instance && instance.status !== 'CONNECTED') {
    return { eligible: false, reason: 'instance_disconnected' };
  }

  const blockingReason = await hasActivityAfterTemplate({
    variants: targets,
    templateSentAtMs: data.templateSentAtMs,
  });
  if (blockingReason) {
    return { eligible: false, reason: blockingReason };
  }

  return {
    eligible: true,
    targetPhone: contact?.phone || cleanPhone,
    contactName: contact?.name || data.contactName || null,
  };
}

/**
 * Executa a verificação 5 minutos após o envio do template:
 * se o cliente não enviou nenhuma mensagem e não houve atendimento manual/teste,
 * pergunta se conseguiu baixar e, se não, onde está tentando baixar.
 */
export async function processTemplateDownloadCheck(
  data: TemplateDownloadCheckJobData
): Promise<TemplateDownloadCheckResult> {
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
    return { status: 'skipped', reason: check.reason };
  }

  if (!(await claimFollowupSendDedupe(cleanPhone, data.templateSentAtMs))) {
    return { status: 'skipped', reason: 'already_sent' };
  }

  const message = buildTemplateDownloadCheckMessage(check.contactName);
  await evolutionApi.sendTextMessage(
    data.instanceName,
    check.targetPhone,
    message
  );
  await prisma.chatbotLog.create({
    data: {
      phone: check.targetPhone,
      messageIn: '[Follow-up automático 5min pós-template]',
      messageOut: message,
      source: 'FOLLOWUP_5M',
    },
  });

  logger.info(
    '[TemplateFollowUp] ✅ Pergunta pós-template (5min) enviada por ausência de resposta',
    {
      phone: check.targetPhone,
      instanceName: data.instanceName,
      templateName: data.templateName || undefined,
    }
  );

  return { status: 'sent' };
}
