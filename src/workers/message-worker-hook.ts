import { prisma } from '../lib/prisma';
import { evolutionApi } from '../lib/evolution';
import { getNextWhatsAppInstance } from '../lib/chip-router';
import { logger } from '../lib/logger';
import { formatMessageText } from '../lib/spintax';
import { recordMessageLogHookTracking } from '../lib/message-log-tracking';
import { advanceContactCrmStage } from '../lib/crm-pipeline';
import { isOnReplyHookTemplate } from '../lib/campaign-hook-query';
import { dispatchHookMessageWithFallback } from './message-worker-hook-dispatch';
import { handleFailedMessageDelivery } from './message-worker-post-send';
import {
  checkAndUpdateCampaignStatus,
  computeBatchAwareNextDelayMs,
  scheduleNextInCampaign,
} from './message-worker-status';

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Valida se o número possui WhatsApp ativo antes de qualquer disparo; caso contrário,
 * marca opt-out/'sem-whatsapp' e agenda o próximo contato em 2s.
 */
export async function handlePreflightWhatsAppCheck(params: {
  phone: string;
  contactId: string;
  campaignId: string;
  messageLogId: string;
  existingTags: string[] | null | undefined;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<boolean> {
  const {
    phone,
    contactId,
    campaignId,
    messageLogId,
    existingTags,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;
  try {
    const probeInstance = await getNextWhatsAppInstance(
      [],
      campaignAllowedInstances,
      isOnlyMature,
      { markUsed: false }
    );
    if (!probeInstance) return false;

    const waCheck = await evolutionApi.checkWhatsAppNumber(
      probeInstance,
      phone
    );
    if (waCheck.exists) return false;

    logger.warn(
      '🚫 [Pre-flight Check] Número sem WhatsApp ativo detectado antes do envio — disparo cancelado e contato marcado!',
      { phone, contactId, messageLogId }
    );

    const currentTags = existingTags || [];
    const updatedTags = currentTags.includes('sem-whatsapp')
      ? currentTags
      : [...currentTags, 'sem-whatsapp'];

    await prisma.contact.update({
      where: { id: contactId },
      data: { tags: updatedTags, optOut: true, optOutAt: new Date() },
    });
    await advanceContactCrmStage({ contactId, phone, targetRole: 'LOST' });

    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: {
        status: 'FAILED',
        error: 'Número de telefone não possui conta ativa no WhatsApp',
      },
    });

    await checkAndUpdateCampaignStatus(campaignId);
    await scheduleNextInCampaign(campaignId, 2000);
    return true;
  } catch (checkErr: unknown) {
    logger.warn(
      '[Pre-flight Check] Verificação indisponível; envio bloqueado e campanha pausada:',
      { error: errMsg(checkErr), campaignId, messageLogId }
    );
    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: {
        status: 'FAILED',
        error: 'Verificação pré-envio indisponível; mensagem não enviada',
      },
    });
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: 'PAUSED' },
    });
    return true;
  }
}

export interface HookCampaignLogLike {
  hookStatus?: string | null;
  campaign: {
    id: string;
    delayMin?: number | null;
    delayMax?: number | null;
    batchSize?: number | null;
    batchCooldown?: number | null;
    template: {
      enableHook?: boolean;
      hookMessage?: string | null;
      hookVariants?: string[] | null;
      hookMode?: string | null;
      hookDelay?: number | null;
    };
  };
}

interface ChosenHookMessage {
  formattedText: string;
  rawTemplateText: string;
  hookVariantIndex: number;
}

function buildHookMessageText(
  template: HookCampaignLogLike['campaign']['template'],
  contactName: string,
  groupLink: string
): ChosenHookMessage | null {
  if (!template.enableHook) return null;

  const candidates: Array<{ index: number; text: string }> = [];
  if (template.hookMessage && template.hookMessage.trim().length > 0) {
    candidates.push({ index: 0, text: template.hookMessage });
  }
  (template.hookVariants || []).forEach((variant, idx) => {
    if (variant && variant.trim().length > 0) {
      candidates.push({ index: idx + 1, text: variant });
    }
  });

  const chosen =
    candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : { index: 0, text: 'Olá {{nome}}, tudo bem?' };

  return {
    formattedText: formatMessageText(chosen.text, {
      name: contactName,
      link: groupLink,
    }),
    rawTemplateText: chosen.text,
    hookVariantIndex: chosen.index,
  };
}

async function handleHookFollowUpTiming(params: {
  hookMode?: string | null;
  hookDelay?: number | null;
  campaign: HookCampaignLogLike['campaign'];
  campaignId: string;
  phone: string;
  messageLogId: string;
}): Promise<boolean> {
  const { hookMode, hookDelay, campaign, campaignId, phone, messageLogId } =
    params;

  if (hookMode === 'DELAY') {
    const delayMs = (hookDelay || 15) * 1000;
    logger.info(
      `Aguardando ${hookDelay || 15}s para envio do template principal (2 balões)...`,
      { phone }
    );
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return false;
  }

  logger.info(
    'Aguardando resposta do contato para disparar o template principal',
    { phone, messageLogId }
  );
  await checkAndUpdateCampaignStatus(campaignId);
  const nextDelayMs = await computeBatchAwareNextDelayMs(campaign);
  await scheduleNextInCampaign(campaignId, nextDelayMs);
  return true;
}

async function resolveExistingHookGuard(params: {
  hookStatus?: string | null;
  template: HookCampaignLogLike['campaign']['template'];
  phone: string;
  messageLogId: string;
  campaignId: string;
}): Promise<boolean | null> {
  const { hookStatus, template, phone, messageLogId, campaignId } = params;
  if (hookStatus === 'SENT') {
    if (isOnReplyHookTemplate(template)) {
      logger.info(
        '[Hook] Contato já recebeu mensagem prévia e aguarda resposta (ON_REPLY); bloqueando envio direto do template principal.',
        { phone, messageLogId }
      );
      await scheduleNextInCampaign(campaignId, 1000);
      return true;
    }
    return false;
  }

  if (hookStatus === 'REPLIED') {
    logger.info(
      '[Hook] Contato já respondeu à mensagem prévia; entrega conduzida pelo webhook.',
      { phone, messageLogId }
    );
    return true;
  }

  return null;
}

/**
 * Executa envio de mensagem prévia (gancho anti-bloqueio). Retorna `true` quando o
 * fluxo já tratou/interrompeu a etapa atual e NÃO deve disparar o template principal direto.
 */
export async function processAntiBanHookStep(params: {
  log: HookCampaignLogLike;
  phone: string;
  contactId: string;
  contactName: string;
  groupLink: string;
  campaignId: string;
  messageLogId: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<boolean> {
  const {
    log,
    phone,
    contactId,
    contactName,
    groupLink,
    campaignId,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;
  const template = log.campaign.template;
  if (!template.enableHook) return false;

  const existingDecision = await resolveExistingHookGuard({
    hookStatus: log.hookStatus,
    template,
    phone,
    messageLogId,
    campaignId,
  });
  if (existingDecision !== null) return existingDecision;

  const chosenHook = buildHookMessageText(template, contactName, groupLink);
  if (!chosenHook) return false;

  const dispatchResult = await dispatchHookMessageWithFallback({
    phone,
    hookText: chosenHook.formattedText,
    messageLogId,
    campaignId,
    contactId,
    campaignAllowedInstances,
    isOnlyMature,
  });

  if (dispatchResult.status === 'rescheduled') return true;
  if (dispatchResult.status === 'failed') {
    logger.warn(
      '🛡️❌ Falha no envio da mensagem prévia anti-bloqueio — disparo direto do template principal bloqueado.',
      { phone, messageLogId, error: dispatchResult.lastErrorMsg }
    );
    await handleFailedMessageDelivery({
      messageLogId,
      campaignId,
      contactId,
      phone,
      activeInstanceName: dispatchResult.activeInstanceName,
      lastErrorMsg: dispatchResult.lastErrorMsg,
    });
    return true;
  }

  await prisma.messageLog.update({
    where: { id: messageLogId },
    data: {
      hookStatus: 'SENT',
      hookMessageId: dispatchResult.hookMessageId,
      hookSentAt: new Date(),
    },
  });
  await recordMessageLogHookTracking({
    messageLogId,
    hookInstanceName: dispatchResult.hookInstanceName,
    hookVariantIndex: chosenHook.hookVariantIndex,
    hookVariantText: chosenHook.rawTemplateText,
  });
  await advanceContactCrmStage({ phone, targetRole: 'MESSAGE_SENT' });

  return handleHookFollowUpTiming({
    hookMode: template.hookMode,
    hookDelay: template.hookDelay,
    campaign: log.campaign,
    campaignId,
    phone,
    messageLogId,
  });
}
