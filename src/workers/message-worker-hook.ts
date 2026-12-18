import { prisma } from '../lib/prisma';
import { evolutionApi, extractSentMessageId } from '../lib/evolution';
import {
  getNextWhatsAppInstance,
  reportChipFailure,
  reportChipSuccess,
} from '../lib/chip-router';
import { logger } from '../lib/logger';
import { formatMessageText } from '../lib/spintax';
import { recordMessageLogHookTracking } from '../lib/message-log-tracking';
import { advanceContactCrmStage } from '../lib/crm-pipeline';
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
      '[Pre-flight Check] Erro ao verificar WhatsApp (prosseguindo com envio normal):',
      { error: errMsg(checkErr) }
    );
    return false;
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

async function dispatchHookMessageWithFallback(params: {
  phone: string;
  hookText: string;
  messageLogId: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<{
  hookSentSuccess: boolean;
  hookMessageId: string | null;
  hookInstanceName: string | null;
}> {
  const {
    phone,
    hookText,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;
  const hookInstanceName = await getNextWhatsAppInstance(
    [],
    campaignAllowedInstances,
    isOnlyMature
  );

  try {
    const hookResp = await evolutionApi.sendTextMessage(
      hookInstanceName,
      phone,
      hookText
    );
    const hookMessageId = extractSentMessageId(hookResp);
    await reportChipSuccess(hookInstanceName);
    logger.info('🛡️ Mensagem prévia anti-bloqueio enviada!', {
      messageLogId,
      phone,
      instance: hookInstanceName,
      hookMessageId,
    });
    return { hookSentSuccess: true, hookMessageId, hookInstanceName };
  } catch (hookErr: unknown) {
    const primaryMsg = errMsg(hookErr);
    logger.warn(
      'Falha no envio da mensagem prévia anti-bloqueio com chip primário, tentando fallback...',
      { error: primaryMsg }
    );
    await reportChipFailure(hookInstanceName, primaryMsg);

    const fallback = await getNextWhatsAppInstance(
      [hookInstanceName],
      campaignAllowedInstances,
      isOnlyMature
    );
    if (fallback && fallback !== hookInstanceName) {
      try {
        const hookFbResp = await evolutionApi.sendTextMessage(
          fallback,
          phone,
          hookText
        );
        const hookMessageId = extractSentMessageId(hookFbResp);
        await reportChipSuccess(fallback);
        return {
          hookSentSuccess: true,
          hookMessageId,
          hookInstanceName: fallback,
        };
      } catch (fbErr: unknown) {
        await reportChipFailure(fallback, errMsg(fbErr));
      }
    }
    return {
      hookSentSuccess: false,
      hookMessageId: null,
      hookInstanceName: null,
    };
  }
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
  const hasHookEnabled =
    template.enableHook &&
    (template.hookMessage ||
      (template.hookVariants && template.hookVariants.length > 0));
  if (!hasHookEnabled) return null;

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

  if (hookMode === 'ON_REPLY') {
    logger.info(
      'Aguardando resposta do contato para disparar o template principal',
      { phone, messageLogId }
    );
    await checkAndUpdateCampaignStatus(campaignId);
    const nextDelayMs = await computeBatchAwareNextDelayMs(campaign);
    await scheduleNextInCampaign(campaignId, nextDelayMs);
    return true;
  }

  if (hookMode === 'DELAY') {
    const delayMs = (hookDelay || 15) * 1000;
    logger.info(
      `Aguardando ${hookDelay || 15}s para envio do template principal (2 balões)...`,
      { phone }
    );
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  return false;
}

/**
 * Executa envio de mensagem prévia (gancho anti-bloqueio). Retorna `true` se o modo
 * for ON_REPLY e o job atual já encerrou esperando resposta do contato.
 */
export async function processAntiBanHookStep(params: {
  log: HookCampaignLogLike;
  phone: string;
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
    contactName,
    groupLink,
    campaignId,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;
  if (log.hookStatus === 'SENT' || log.hookStatus === 'REPLIED') return false;

  const template = log.campaign.template;
  const chosenHook = buildHookMessageText(template, contactName, groupLink);
  if (!chosenHook) return false;

  const { hookSentSuccess, hookMessageId, hookInstanceName } =
    await dispatchHookMessageWithFallback({
      phone,
      hookText: chosenHook.formattedText,
      messageLogId,
      campaignAllowedInstances,
      isOnlyMature,
    });

  if (!hookSentSuccess) return false;

  await prisma.messageLog.update({
    where: { id: messageLogId },
    data: { hookStatus: 'SENT', hookMessageId, hookSentAt: new Date() },
  });
  await recordMessageLogHookTracking({
    messageLogId,
    hookInstanceName,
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
