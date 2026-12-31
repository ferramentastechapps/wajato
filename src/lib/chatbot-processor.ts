import { prisma } from './prisma';
import { evolutionApi } from './evolution';
import { isWithinBusinessHours } from './warmup-schedule';
import { logger } from './logger';
import { sendSystemAlert } from './system-alert';
import {
  ProcessorOptions,
  _resetRateLimits,
  _setDebounceMs,
  enqueueDebouncedMessage,
  inFlightPhones,
  isPhoneInCampaignCooldown,
  isRateLimited,
  setChatbotCooldown,
  waitForTurn,
} from './chatbot/cooldown-and-debounce';
import {
  ChatbotRuleLike,
  ContactRecordLike,
  applyTagsToContact,
  detectOptIn,
  executeMatchedRuleAction,
  matchesRule,
  removeTagFromContact,
  resolveChatbotConfig,
  resolveCompany,
} from './chatbot/company-and-rules';
import { runChatbotAiResponse } from './chatbot/ai-response-pipeline';
import { OPT_OUT_REPLY, detectOptOut } from './chatbot/opt-out';
import { enrichInboundTextWithMedia } from './chatbot/media-understanding';
import { expandBrazilianPhoneVariants } from './chat-phone';
import { advanceContactCrmStage } from './crm-pipeline';

export {
  setChatbotCooldown,
  isPhoneInCampaignCooldown,
  _resetRateLimits,
  _setDebounceMs,
};

function getErrorMessage(err: unknown): string | undefined {
  return err instanceof Error ? err.message : undefined;
}

async function acquireIncomingSlot(
  normPhone: string,
  text: string
): Promise<boolean> {
  if (inFlightPhones.has(normPhone)) {
    const gotTurn = await waitForTurn(normPhone);
    if (!gotTurn) {
      logger.info(
        '[Chatbot] Mensagem ignorada — processamento não liberou em 45s para este telefone',
        { phone: normPhone }
      );
      return false;
    }
  }

  if (await isPhoneInCampaignCooldown(normPhone)) {
    logger.info(
      '[Chatbot] Mensagem ignorada — contato em janela de cooldown pós-disparo de gancho',
      { phone: normPhone, text }
    );
    return false;
  }

  return true;
}

async function loadContactAndCheckPause(
  phone: string
): Promise<{ contactRecord: ContactRecordLike | null; paused: boolean }> {
  try {
    let contact = await prisma.contact.findUnique({ where: { phone } });
    const now = new Date();
    let paused = Boolean(
      contact?.chatbotPausedUntil && contact.chatbotPausedUntil > now
    );

    if (!paused && typeof prisma.contact?.findMany === 'function') {
      const variants = expandBrazilianPhoneVariants(phone).filter(
        (v) => v !== phone
      );
      if (variants.length > 0) {
        const matches = await prisma.contact.findMany({
          where: { phone: { in: variants } },
        });
        if (!contact && matches.length > 0) {
          contact = matches[0];
        }
        paused = matches.some((m) =>
          Boolean(m.chatbotPausedUntil && m.chatbotPausedUntil > now)
        );
      }
    }

    if (paused) {
      logger.info('Chatbot ignorado — pausado por resposta manual', {
        phone,
        pausedUntil: contact?.chatbotPausedUntil,
      });
    }
    return { contactRecord: contact, paused };
  } catch (pauseCheckErr: unknown) {
    logger.warn('[Chatbot] Aviso: falha ao verificar pausa do chatbot', {
      phone,
      error: getErrorMessage(pauseCheckErr),
    });
    return { contactRecord: null, paused: false };
  }
}

async function handleOptedOutContact(params: {
  phone: string;
  text: string;
  instanceName: string;
  contactRecord: ContactRecordLike;
  companyId?: string | null;
}): Promise<void> {
  const { phone, text, instanceName, contactRecord, companyId } = params;
  if (!detectOptIn(text)) return;

  try {
    await prisma.contact.update({
      where: { phone },
      data: { optOut: false, optOutAt: null },
    });
    await removeTagFromContact(phone, 'opt-out');
    await advanceContactCrmStage({
      phone,
      targetRole: 'REPLIED',
      force: true,
    });

    const company = await resolveCompany(
      contactRecord,
      companyId,
      instanceName
    );
    const companyName = company?.name || 'nossa equipe';
    await evolutionApi.sendTextMessage(
      instanceName,
      phone,
      `✅ Oi! Que bom que voltou 😊 Você foi reativado em nossa lista da *${companyName}* e poderá receber novidades novamente. Se precisar de algo, é só falar!`
    );
    logger.info('[Chatbot] Opt-in detectado — contato reativado', { phone });
  } catch (optInErr: unknown) {
    logger.error('[Chatbot] Erro ao processar opt-in', {
      phone,
      error: getErrorMessage(optInErr),
    });
  }
}

// Opt-out automático (30/12): "não tenho interesse" e variações registram
// opt-out na hora, antes de regra/IA — campanha já respeita optOut no
// message-worker. Registra mesmo com chatbot pausado (humano atendendo),
// mas só responde o encerramento se não estiver pausado.
async function handleOptOutRequest(params: {
  phone: string;
  text: string;
  instanceName: string;
  contactRecord: ContactRecordLike | null;
  paused: boolean;
}): Promise<boolean> {
  const { phone, text, instanceName, contactRecord, paused } = params;
  if (contactRecord?.optOut || !detectOptOut(text)) return false;

  try {
    await prisma.contact.upsert({
      where: { phone },
      update: { optOut: true, optOutAt: new Date() },
      create: {
        phone,
        name: contactRecord?.name || null,
        optOut: true,
        optOutAt: new Date(),
      },
    });
    await applyTagsToContact(phone, ['opt-out']);
    logger.info('[Chatbot] Opt-out automático registrado', { phone, text });
  } catch (optErr: unknown) {
    logger.error('[Chatbot] Erro ao registrar opt-out automático', {
      phone,
      error: getErrorMessage(optErr),
    });
    return false;
  }

  if (!paused) {
    await evolutionApi.sendTextMessage(instanceName, phone, OPT_OUT_REPLY);
    await prisma.chatbotLog.create({
      data: { phone, messageIn: text, messageOut: OPT_OUT_REPLY, source: 'RULE' },
    });
  }
  return true;
}

async function dispatchAiFallback(params: {
  phone: string;
  text: string;
  instanceName: string;
  contactName: string | null;
  contactRecord: ContactRecordLike | null;
  config: Awaited<ReturnType<typeof resolveChatbotConfig>>;
  companyId?: string | null;
  mediaAttachments?: ProcessorOptions['mediaAttachments'];
  unparsedAudioCount?: number;
}): Promise<void> {
  const {
    phone,
    text,
    instanceName,
    contactName,
    contactRecord,
    config,
    companyId,
  } = params;
  if (!config.aiEnabled) return;

  logger.info('Nenhuma regra encontrada. Gerando resposta com IA', { phone });
  const apiKey = config.geminiApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    logger.error('Chave de API da IA não configurada');
    return;
  }

  const company = await resolveCompany(contactRecord, companyId, instanceName);
  await runChatbotAiResponse({
    phone,
    text,
    instanceName,
    contactName,
    company,
    config,
    apiKey,
    mediaAttachments: params.mediaAttachments,
    unparsedAudioCount: params.unparsedAudioCount,
  });
}

async function processRulesOrAi(params: {
  phone: string;
  text: string;
  cleanText: string;
  instanceName: string;
  contactRecord: ContactRecordLike | null;
  opts: ProcessorOptions;
}): Promise<void> {
  const { phone, text, cleanText, instanceName, contactRecord, opts } = params;
  const contactName = contactRecord?.name || null;

  if (isRateLimited(phone)) {
    logger.info('[Chatbot] Rate limit ativo — mensagem ignorada', { phone });
    return;
  }

  const config = await resolveChatbotConfig(instanceName);
  if (
    config.businessHoursOnly &&
    !isWithinBusinessHours(config.startHour, config.endHour)
  ) {
    logger.info('Mensagem ignorada fora do horário de atendimento', { phone });
    return;
  }

  const enriched = await enrichInboundTextWithMedia({
    text,
    mediaAttachments: opts.mediaAttachments,
    aiApiKey: config.geminiApiKey || process.env.GEMINI_API_KEY,
  });
  const effectiveText = enriched.text || text;
  const effectiveCleanText = effectiveText.trim().toLowerCase() || cleanText;

  const rules = await prisma.chatbotRule.findMany({
    where: { isActive: true },
    orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
  });

  const matchedRule =
    rules.find((rule: ChatbotRuleLike) =>
      matchesRule(effectiveCleanText, rule)
    ) || null;
  if (matchedRule) {
    await executeMatchedRuleAction({
      matchedRule,
      phone,
      contactName,
      text: effectiveText,
      instanceName,
    });
    return;
  }

  if (detectOptIn(effectiveText) && !contactRecord?.optOut) {
    await applyTagsToContact(phone, ['interessado']);
  }

  await dispatchAiFallback({
    phone,
    text: effectiveText,
    instanceName,
    contactName,
    contactRecord,
    config,
    companyId: opts.companyId,
    mediaAttachments: opts.mediaAttachments,
    unparsedAudioCount: enriched.unparsedAudioCount,
  });
}

/**
 * Processa mensagens recebidas do webhook e executa a lógica do chatbot auto-responder.
 * @param phone        Telefone normalizado do remetente
 * @param text         Texto da mensagem recebida
 * @param instanceName Nome da instância WhatsApp que recebeu a mensagem
 * @param opts         Opções adicionais (companyId preferencial)
 */
export async function handleChatbotIncoming(
  phone: string,
  text: string,
  instanceName: string,
  opts: ProcessorOptions = {}
): Promise<void> {
  const normPhone = phone.replace(/\D/g, '');
  const cleanText = text.trim().toLowerCase();
  if (!cleanText && !opts.mediaAttachments?.length) return;

  if (!(await acquireIncomingSlot(normPhone, text))) return;

  inFlightPhones.add(normPhone);
  try {
    const { contactRecord, paused } = await loadContactAndCheckPause(phone);

    if (
      await handleOptOutRequest({
        phone,
        text,
        instanceName,
        contactRecord,
        paused,
      })
    ) {
      return;
    }

    if (paused) return;

    if (contactRecord?.optOut) {
      await handleOptedOutContact({
        phone,
        text,
        instanceName,
        contactRecord,
        companyId: opts.companyId,
      });
      return;
    }

    await processRulesOrAi({
      phone,
      text,
      cleanText,
      instanceName,
      contactRecord,
      opts,
    });
  } catch (error: unknown) {
    const errMsg = getErrorMessage(error) || String(error);
    logger.error(
      'Erro ao processar chatbot incoming',
      error instanceof Error ? error : { error: errMsg }
    );
    void sendSystemAlert(
      `⚠️ *Chatbot falhou ao responder cliente*\n\n` +
        `👤 ${normPhone} — wa.me/${normPhone}\n` +
        `📡 Chip: ${instanceName}\n` +
        `💬 Mensagem: "${text.slice(0, 120)}"\n` +
        `❌ Erro: ${errMsg}`
    );
  } finally {
    inFlightPhones.delete(normPhone);
  }
}

/**
 * Entrada com debounce usada pelo webhook: guarda a mensagem mais recente
 * do telefone e só processa quando o cliente para de digitar por `debounceMs`.
 */
export function handleChatbotIncomingDebounced(
  phone: string,
  text: string,
  instanceName: string,
  opts: ProcessorOptions = {}
): void {
  enqueueDebouncedMessage({
    phone,
    text,
    instanceName,
    opts,
    onFlush: handleChatbotIncoming,
  });
}
