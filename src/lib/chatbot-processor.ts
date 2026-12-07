import { prisma } from './prisma';
import { evolutionApi } from './evolution';
import { isWithinBusinessHours } from './warmup-schedule';
import { logger } from './logger';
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
  applyTagsToContact,
  detectOptIn,
  executeMatchedRuleAction,
  matchesRule,
  removeTagFromContact,
  resolveChatbotConfig,
  resolveCompany,
} from './chatbot/company-and-rules';
import { runChatbotAiResponse } from './chatbot/ai-response-pipeline';

export {
  setChatbotCooldown,
  isPhoneInCampaignCooldown,
  _resetRateLimits,
  _setDebounceMs,
};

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
  if (!cleanText) return;

  if (inFlightPhones.has(normPhone)) {
    const gotTurn = await waitForTurn(normPhone);
    if (!gotTurn) {
      logger.info(
        '[Chatbot] Mensagem ignorada — processamento não liberou em 45s para este telefone',
        {
          phone: normPhone,
        }
      );
      return;
    }
  }

  if (await isPhoneInCampaignCooldown(normPhone)) {
    logger.info(
      '[Chatbot] Mensagem ignorada — contato em janela de cooldown pós-disparo de gancho',
      {
        phone: normPhone,
        text,
      }
    );
    return;
  }

  inFlightPhones.add(normPhone);

  try {
    let contactName: string | null = null;
    let contactRecord: any = null;

    try {
      const contact = await (prisma.contact as any).findUnique({
        where: { phone },
      });
      contactRecord = contact;
      if (contact?.name) contactName = contact.name;

      if (
        contact?.chatbotPausedUntil &&
        contact.chatbotPausedUntil > new Date()
      ) {
        logger.info('Chatbot ignorado — pausado por resposta manual', {
          phone,
          pausedUntil: contact.chatbotPausedUntil,
        });
        return;
      }
    } catch (pauseCheckErr: any) {
      logger.warn?.('[Chatbot] Aviso: falha ao verificar pausa do chatbot', {
        phone,
        error: pauseCheckErr?.message,
      });
    }

    if (contactRecord?.optOut) {
      if (detectOptIn(text)) {
        try {
          await (prisma.contact as any).update({
            where: { phone },
            data: { optOut: false, optOutAt: null },
          });
          await removeTagFromContact(phone, 'opt-out');

          const company = await resolveCompany(
            contactRecord,
            opts.companyId,
            instanceName
          );
          const companyName = company?.name || 'nossa equipe';
          await evolutionApi.sendTextMessage(
            instanceName,
            phone,
            `✅ Oi! Que bom que voltou 😊 Você foi reativado em nossa lista da *${companyName}* e poderá receber novidades novamente. Se precisar de algo, é só falar!`
          );
          logger.info('[Chatbot] Opt-in detectado — contato reativado', {
            phone,
          });
        } catch (optInErr: any) {
          logger.error('[Chatbot] Erro ao processar opt-in', {
            phone,
            error: optInErr?.message,
          });
        }
      }
      return;
    }

    if (isRateLimited(phone)) {
      logger.info('[Chatbot] Rate limit ativo — mensagem ignorada', { phone });
      return;
    }

    const config = await resolveChatbotConfig(instanceName);

    if (
      config.businessHoursOnly &&
      !isWithinBusinessHours(config.startHour, config.endHour)
    ) {
      logger.info('Mensagem ignorada fora do horário de atendimento', {
        phone,
      });
      return;
    }

    const rules = await (prisma.chatbotRule as any).findMany({
      where: { isActive: true },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });

    const matchedRule =
      rules.find((rule: any) => matchesRule(cleanText, rule)) || null;
    if (matchedRule) {
      await executeMatchedRuleAction({
        matchedRule,
        phone,
        contactName,
        text,
        instanceName,
      });
      return;
    }

    if (detectOptIn(text) && !contactRecord?.optOut) {
      await applyTagsToContact(phone, ['interessado']);
    }

    if (!config.aiEnabled) return;

    logger.info('Nenhuma regra encontrada. Gerando resposta com IA', { phone });

    const apiKey = config.geminiApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      logger.error('Chave de API da IA não configurada');
      return;
    }

    const company = await resolveCompany(
      contactRecord,
      opts.companyId,
      instanceName
    );
    await runChatbotAiResponse({
      phone,
      text,
      instanceName,
      contactName,
      company,
      config,
      apiKey,
    });
  } catch (error: any) {
    logger.error('Erro ao processar chatbot incoming', error);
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
  enqueueDebouncedMessage(
    phone,
    text,
    instanceName,
    opts,
    handleChatbotIncoming
  );
}
